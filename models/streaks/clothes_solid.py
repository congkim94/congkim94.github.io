"""Clothes for computers, which draw them live (solid/ in home-streaks). OUT=<folder with hang.npz, see clothes_all.sh> PX=1024 SPP=32 python clothes_solid.py <what> <folder for the files>

It makes two files. solid-<what>.webp has two pictures of its cloth in one: its color, with the shade in its seams and next to what is sewn on, and which way each place of it faces. solid-<what>.bin has its
net: how it hangs, the ways that it lies when somebody laid it down, and what is sewn on as light models, each point of which rides on the cloth. All of it is in meters, x to the side, y up and z to the front."""
import sys, os, json, math, time, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import bpy, bmesh
from clothes import CLOTHES
from clothes_fine import *
from clothes_flat import down, ironed, laid, soft
from clothes_limbs import isLimb, spread
from clothes_net import Net, linear
from files import pack
what, folder = sys.argv[1:3]; OUT, PX, SPP = os.environ['OUT'], int(os.environ.get('PX', 1024)), int(os.environ.get('SPP', 32)); it = CLOTHES[what]; its = it['solid']
FINE, SMALL, HARD = .0105, .045, ('horn', 'dark', 'steel', 'black') # m: how fine the net of what is sewn on is, and what is so small that it doesn't bend with the cloth. And what isn't cloth
STEP, OFF, LOW = .0005, .00005, .0006 # m: how exactly its points are told, and those of what is sewn on. And how far that is from the cloth where it is flat on it
began = time.time()
def say(*all_): print(what, *all_, f'{time.time()-began:.0f} s', flush=True)

# --- Its net: few points, that are all about as far from each other, each after one that is next to it. And how it hangs and lies
kept = np.load(f'{OUT}/hang.npz'); whole, faces0 = kept['rest'].astype(float), kept['faces'].astype(int)
if np.einsum('ij,ij->', whole[faces0[:,0]]-whole.mean(0), np.cross(whole[faces0[:,1]]-whole[faces0[:,0]], whole[faces0[:,2]]-whole[faces0[:,0]])) < 0: faces0 = faces0[:, ::-1]
rest, faces = even(whole, faces0, its['edge']); N = len(rest); beside = [[] for _ in range(N)]
for a, b in edges_of(faces)[0].tolist(): beside[a].append(b); beside[b].append(a)
order, seen = [0], {0}
for k in order:
    for b in sorted(beside[k]):
        if b not in seen: seen.add(b); order.append(b)
assert len(order) == N, 'it is in more than one piece'
place = np.empty(N, int); place[order] = np.arange(N); rest = rest[order]; faces = place[faces]; faces = np.array([np.roll(t, -int(np.argmin(t))) for t in faces]); faces = faces[np.lexsort((faces[:,2], faces[:,1], faces[:,0]))]
on, much = Nearest(whole, faces0)(rest); hang = taken(Net(faces0, len(whole)).calm(kept['falls'][-1].astype(float), it['looks']['rim']), faces0, on, much); apart = spread(what, rest, hang, its['away'])
flat, kept_ = ironed(what, faces, rest, apart); lies = [down(laid(what, faces, rest, flat, kept_, how) if any(how) else flat) for how in its['lies']]; fine = Round(faces, N); at, out = fine(rest); say('a net of', N, 'points, which is drawn as one of', len(at))

# --- What it looks like, at rest (clothes_look.py), and what is sewn on
np.savez(f'{OUT}/rest.npz', rest=whole, faces=faces0, falls=np.array([whole])); sys.argv = ['clothes_look.py', what, f'{OUT}/rest.npz', '0', what]; os.environ['QUICK'] = '1'; look = {'__file__': f'{here}/clothes_look.py'}; exec(open(f'{here}/clothes_look.py').read(), look); cloth = look['o']; say('its look')
ours = lambda p: np.c_[p[:,0], p[:,2], -p[:,1]]; theirs = lambda p: np.c_[p[:,0], -p[:,2], p[:,1]] # Blender has z up
def numbers(data, name, size): got = np.empty(len(data)*size); data.foreach_get(name, got); return got.reshape(-1, size) if size > 1 else got
base = Nearest(at, fine.faces); sewn = []
def rides(p, n, isHard, way=None):
    """how each of its points rides on the cloth: on which triangle, how much its corners count, how far it is from there, and how it faces. way: see Nearest"""
    on, much = base(p.mean(0, keepdims=True)) if isHard else base(p, way)
    if isHard: on, much = np.repeat(on, len(p)), np.repeat(much, len(p), 0)
    foot, F = frames(at, out, fine.faces, on, much); off = np.einsum('nij,nj->ni', F, p-foot); up = off[:,2].min() if isHard else off[:,2]; off[:,2] += np.where(up > .006, (up-.006)*(its['rises']-1), 0); return on, much, off, np.einsum('nij,nj->ni', F, n) # what stands out far is pressed down a little
def pressed(p, way, seam):
    """a piece of cloth that is sewn on, as flat on the garment as that is where it goes into a seam, and where it gets to its side or its back: a corner there would stand out once the garment lies on the floor. seam: 0 in a seam, up to 1 further away"""
    on, much = base(p, way); foot, _ = frames(at, out, fine.faces, on, much); up = taken(out, fine.faces, on, much); up /= np.linalg.norm(up, axis=1, keepdims=True); high = ((p-foot)*up).sum(1); return p-up*(np.maximum(high-LOW, 0)*(1-soft(up[:,2]/.6)*seam))[:,None]
def shell(p, f, thick, seam):
    """a piece of cloth: its upper side, and its edge, which is round. It gets as thin as nothing where it is sewn into a seam. seam: see pressed()"""
    n = ways(p, f); e, many = edges_of(f); rim = {tuple(k) for k in e[many == 1].tolist()}; after = {a: b for t in f.tolist() for a, b in zip(t, t[1:]+t[:1]) if (min(a, b), max(a, b)) in rim}; before = {b: a for a, b in after.items()}; ends = np.array(sorted(after)); nth = {k: i for i, k in enumerate(ends.tolist())}
    along = p[[after[k] for k in ends.tolist()]]-p[[before.get(k, k) for k in ends.tolist()]]; aside = np.cross(along, n[ends]); aside /= np.maximum(np.linalg.norm(aside, axis=1, keepdims=True), 1e-12); thick = thick*np.maximum(seam, .1)[:,None]; q, w, rows = [p+n*thick], [n.copy()], [ends]; w[0][ends] = n[ends]*.87+aside*.5; thin = seam[ends] < .05; w[0][ends[thin]] = n[ends[thin]]; q[0][ends[thin]] = p[ends[thin]]
    for up, far, tilt in ((.6, .3, .35), (-.15, .2, -.15)): rows.append(sum(map(len, q))+np.arange(len(ends))); q.append(p[ends]+n[ends]*thick[ends]*up+aside*thick[ends]*far); w.append(n[ends]*tilt+aside*math.sqrt(1-tilt*tilt))
    strips = [t for one, two in zip(rows, rows[1:]) for k in ends.tolist() for i, j in [(nth[k], nth[after[k]])] if not (thin[i] and thin[j]) for t in ((one[j], one[i], two[i]), (one[j], two[i], two[j]))]; return np.concatenate(q), np.concatenate(w), np.r_[f, np.array(strips)], np.r_[np.arange(len(p)), ends, ends]
def hard(p, f):
    """what has sharp edges: there each side faces its own way"""
    t = p[f]; n = np.cross(t[:,1]-t[:,0], t[:,2]-t[:,0]); unit = n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15); at = [[] for _ in p]; [at[v].append(k) for k, q in enumerate(f.tolist()) for v in q]; seen, of, w, g = {}, [], [], np.empty_like(f)
    for k, q in enumerate(f.tolist()):
        for i, v in enumerate(q):
            near = tuple(j for j in at[v] if unit[j]@unit[k] > .75)
            if (v, near) not in seen: seen[v, near] = len(of); of.append(v); way = n[list(near)].sum(0); w.append(way/max(np.linalg.norm(way), 1e-15))
            g[k, i] = seen[v, near]
    return p[of], np.array(w), g
for o in [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE') and o != cloth]:
    paint = o.material_slots[0].material; isHard = paint.name.split('.')[0] in HARD
    if 't' in o.modifiers and 'b' in o.modifiers:
        d = o.data; b = bmesh.new(); b.from_mesh(d); bmesh.ops.triangulate(b, faces=b.faces[:]); f = np.array([[v.index for v in t.verts] for t in b.faces]); b.free(); p = ours(numbers(d.vertices, 'co', 3)); own = numbers(d.attributes['rest'].data, 'vector', 3), np.c_[numbers(d.attributes['rim'].data, 'value', 1), numbers(d.attributes['seam'].data, 'value', 1)]
        q, g = even(p, f, FINE, 10); on, much = Nearest(p, f)(q); r, (rim, seam) = taken(own[0], f, on, much), taken(own[1], f, on, much).T; seam = soft(seam/.018); on, much = base(q)
        if (ways(q, g)*taken(out, fine.faces, on, much)).sum() < 0: g = g[:, ::-1]
        way = ways(q, g); q, n, g, of = shell(pressed(q, way, seam), g, o.modifiers['t'].thickness, seam); r, rim, way, seam = r[of], rim[of], way[of], seam[of]
    else:
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = bpy.data.meshes.new_from_object(e); m.transform(o.matrix_world); b = bmesh.new(); b.from_mesh(m); bmesh.ops.triangulate(b, faces=b.faces[:]); bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=1e-6); b.to_mesh(m); b.free(); few = bpy.data.objects.new('few', m); bpy.context.collection.objects.link(few)
        fewer = few.modifiers.new('fewer', 'DECIMATE'); fewer.ratio = min(1, {'dark': 14}.get(paint.name.split('.')[0], 150 if np.ptp(numbers(m.vertices, 'co', 3), 0).max() < SMALL else 900)/max(len(m.polygons), 1)); e = few.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q = ours(numbers(e.vertices, 'co', 3)); g = np.array([p.vertices[:] for p in e.polygons]); bpy.data.objects.remove(few, do_unlink=True)
        all_ = ours(numbers(m.vertices, 'co', 3)), np.array([p.vertices[:] for p in m.polygons]); faced = lambda p, f: np.cross(p[f[:,1]]-p[f[:,0]], p[f[:,2]]-p[f[:,0]]); on, _ = Nearest(*all_)(q[g].mean(1)); over = (faced(q, g)*faced(*all_)[on]).sum(1) < 0; g[over] = g[over][:, ::-1] # with fewer triangles some of them lie the wrong way round
        if np.einsum('ij,ij->', q[g[:,0]]-q.mean(0), faced(q, g)) < 0: g = g[:, ::-1]
        q, n, g = hard(q, g); r, rim, way, seam = q, np.ones(len(q)), None, np.ones(len(q))
    sewn.append(dict(paint=paint, rides=rides(q, n, isHard and np.ptp(q, 0).max() < SMALL, way), faces=g, rest=r, rim=rim, seam=seam, shine=isHard*(.5 if paint.name.startswith('horn') else 1.), at=q))
say(len(sewn), 'things sewn on, of', sum(len(s['rest']) for s in sewn), 'points and', sum(len(s['faces']) for s in sewn), 'triangles')

# --- Laid flat for its picture
import xatlas
charts = xatlas.ChartOptions(); charts.max_iterations = 4; charts.max_cost = 12; charts.normal_deviation_weight = .6; charts.normal_seam_weight = .5; charts.roundness_weight = .01; charts.straightness_weight = 2
packing = xatlas.PackOptions(); packing.resolution = PX; packing.padding = max(3, PX//256); packing.bruteForce = PX < 700; packing.blockAlign = True
atlas = xatlas.Atlas(); atlas.add_mesh(rest.astype('f4'), faces.astype('u4')); [atlas.add_mesh(s['at'].astype('f4'), s['faces'].astype('u4')) for s in sewn]; atlas.generate(charts, packing); assert atlas.atlas_count == 1, 'it needs more than one picture'
def unwrapped(k): of, index, uv = atlas[k]; return of.astype(int), index.astype(int), uv.astype(float)
of, index, uv = unwrapped(0); first = np.full(N, -1)
for k in range(len(of)-1, -1, -1): first[of[k]] = k
others = np.array([k for k in range(len(of)) if first[of[k]] != k], int); corners = np.r_[first, others]; number = np.empty(len(of), int); number[corners] = np.arange(len(of)); uv = uv[corners]; index = number[index]; of = of[corners]; assert (of[index] == faces).all() # each point has a corner with its number, and the other ones come after all of them
for k, s in enumerate(sewn): s['of'], s['index'], s['uv'] = unwrapped(k+1)
say('laid flat in', atlas.chart_count, 'pieces, which take', f'{atlas.utilization*100:.0f} % of the picture')

# --- What is seen there, while its sleeves and its legs are out of the way
def cut(t):
    """the corners of the finest triangles on the picture, from those of the even ones"""
    a, b, c = t.transpose(1, 0, 2); p, q, r = (a+b)/2, (b+c)/2, (c+a)/2; new = np.empty((len(t)*4, 3, 2)); new[0::4] = np.stack([a, p, r], 1); new[1::4] = np.stack([b, q, p], 1); new[2::4] = np.stack([c, r, q], 1); new[3::4] = np.stack([p, q, r], 1); return new
there, outs = fine(apart); points, tris, flats, rests, rims, paints, kinds = [there], [fine.faces], [cut(cut(uv[index]))], [at], [np.ones(len(at))], [np.zeros(len(fine.faces), int)], [cloth.data.materials[0]]; on, much = Nearest(whole, faces0)(at); count = len(there)
for s in sewn:
    foot, F = frames(there, outs, fine.faces, *s['rides'][:2]); p = foot+np.einsum('nji,nj->ni', F, s['rides'][2]); points.append(p); tris.append(s['faces']+count); flats.append(s['uv'][s['index']]); rests.append(s['rest']); rims.append(s['rim']); count += len(p)
    if s['paint'] not in kinds: kinds.append(s['paint'])
    paints.append(np.full(len(s['faces']), kinds.index(s['paint'])))
points, tris, flats, paints = np.concatenate(points), np.concatenate(tris), np.concatenate(flats), np.concatenate(paints)
def net_of(some):
    """so many of its triangles"""
    d = bpy.data.meshes.new('low'); d.from_pydata(theirs(points).tolist(), [], tris[some].tolist()); d.uv_layers.new(name='uv').data.foreach_set('uv', flats[some].ravel()); [d.materials.append(m) for m in kinds]; d.polygons.foreach_set('material_index', paints[some]); d.polygons.foreach_set('use_smooth', [True]*len(d.polygons)); return d
d = net_of(slice(None))
for name, kind, values in (('rest', 'FLOAT_VECTOR', np.concatenate(rests)), ('rim', 'FLOAT', np.concatenate(rims))): d.attributes.new(name, kind, 'POINT').data.foreach_set('vector' if kind != 'FLOAT' else 'value', values.astype('f').ravel())
own = cloth.data.attributes
if 'down' in own: all_ = np.ones(count, 'f'); all_[:len(at)] = (numbers(own['down'].data, 'value', 1)[faces0[on]]*much).sum(1); d.attributes.new('down', 'FLOAT', 'POINT').data.foreach_set('value', all_)
if 'stripe' in own: # its stripes run on from one triangle to the next, but not everywhere: so each triangle has its own
    each = numbers(own['stripe'].data, 'value', 1).reshape(-1, 3); ends = np.array([p.vertices[:] for p in cloth.data.polygons]); t, w = Nearest(whole, ends)(at[fine.faces].mean(1)); a, b, c = whole[ends[t]].transpose(1, 0, 2); n = np.cross(b-a, c-a); k = (n*n).sum(1); all_ = np.zeros((len(d.polygons), 3), 'f')
    for i in range(3): p = at[fine.faces[:,i]]; v, u = (np.cross(p-a, c-a)*n).sum(1)/k, (np.cross(b-a, p-a)*n).sum(1)/k; all_[:len(t), i] = each[t,0]*(1-v-u)+each[t,1]*v+each[t,2]*u
    d.attributes.new('stripe', 'FLOAT', 'CORNER').data.foreach_set('value', all_.ravel())
low = bpy.data.objects.new('low', d); scene = bpy.context.scene; bpy.context.collection.objects.link(low)
for o in list(scene.objects):
    if o != low: bpy.data.objects.remove(o, do_unlink=True)
low.select_set(True); bpy.context.view_layer.objects.active = low; WIDE = PX*2; scene.cycles.use_denoising = False; bake = scene.render.bake; bake.margin = 0; bake.use_clear = True; bake.normal_space = 'TANGENT'; image = bpy.data.images.new('baked', WIDE, WIDE, float_buffer=True); image.colorspace_settings.name = 'Non-Color'; mains = []
for m in kinds:
    tree = m.node_tree; node = tree.nodes.new('ShaderNodeTexImage'); node.image = image; tree.nodes.active = node; mains.append((tree, next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED'), next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')))
    for n in tree.nodes: # its threads are smaller than a dot of the page
        if n.type == 'BUMP' and n.inputs['Distance'].default_value < .0008: n.inputs['Strength'].default_value = 0
def picture(kind, samples): scene.cycles.samples = samples; bpy.ops.object.bake(type=kind); got = np.empty(WIDE*WIDE*4, 'f4'); image.pixels.foreach_get(got); return got.reshape(WIDE, WIDE, 4)
faced = picture('NORMAL', 4); scene.world.light_settings.distance = .03; limb = np.zeros(len(at), int); deep = 0
for s_ in (1, -1): on, along = isLimb(what, at, s_); limb[on & (along > .03)] = s_
limb = np.concatenate([limb[fine.faces[:,0]], *[np.where(s['seam'][s['faces']].mean(1) < .5, 2, limb[fine.faces[s['rides'][0][s['faces'][:,0]], 0]]) for s in sewn]])
for part in np.unique(limb): low.data = net_of(limb == part); deep = np.maximum(deep, picture('AO', SPP)[...,0]) # a sleeve and the rest move against each other, so the one doesn't shade the other. And where something is flat on the cloth it is one with it
low.data = d
for tree, main, end in mains:
    glow = tree.nodes.new('ShaderNodeEmission'); color = main.inputs['Base Color']
    if color.links: tree.links.new(color.links[0].from_socket, glow.inputs[0])
    else: glow.inputs[0].default_value = color.default_value
    tree.links.new(glow.outputs[0], end.inputs[0])
color = picture('EMIT', 4); hole = color[...,:3].max(-1) <= 0
from scipy import ndimage as nd
def smaller(seen):
    """half as large, without what is empty, and that gets the color of what is next to it"""
    some = (~hole).reshape(PX, 2, PX, 2).sum((1, 3)); all_ = (seen*~hole[...,None]).reshape(PX, 2, PX, 2, -1).sum((1, 3))/np.maximum(some, 1)[...,None]; near = nd.distance_transform_edt(some == 0, return_distances=False, return_indices=True); return all_[tuple(near)], some > 0
deep = nd.gaussian_filter(np.where(hole, 1, deep), .8); color, isThere = smaller(color[...,:3]*(.25+.75*deep)[...,None]); faced, _ = smaller(faced[...,:3]*2-1); faced /= np.maximum(np.linalg.norm(faced, axis=-1, keepdims=True), 1e-6); say('its surface')

# --- Both files. Its color is the one that it should have as it lies there (clothes.py)
color = nd.gaussian_filter(color, (.5, .5, 0))*linear(it['looks']['color'])/np.median(color[isThere], 0); top = np.percentile(color[isThere], 99.9, axis=0)
from PIL import Image
byte = lambda a: (np.clip(a, 0, 1)*255).round().astype('u1')[::-1]; Image.fromarray(np.concatenate([byte(np.sqrt(np.clip(color/top, 0, 1))), byte(faced*.5+.5)], 1)).save(f'{folder}/solid-{what}.webp', quality=76, method=6)
whole_ = lambda a, step: np.round(np.asarray(a)/step).astype('i8'); square = lambda uv: whole_(np.c_[uv[:,0], 1-uv[:,1]], 1/65535); many, parts, lists = 0, [], []
for s in sewn: # each in the order of the triangles that it rides on
    on, much, off, n = [a[s['of']] for a in s['rides']]; order = np.argsort(on, kind='stable'); number = np.empty(len(order), int); number[order] = np.arange(len(order)); parts.append(np.c_[on, whole_(much[:,1:], 1/16383), whole_(off, OFF), whole_(n, 1/127), square(s['uv']), np.full(len(on), round(s['shine']*255))][order]); lists.append(number[s['index']]+many); many += len(order)
parts, lists = (np.concatenate(parts), np.concatenate(lists)) if sewn else (np.zeros((0, 12), int), np.zeros((0, 3), int))
some = [0]; far = np.linalg.norm(hang-hang[0], axis=1) # a few of its points that stand out the most
while len(some) < 26: some.append(int(far.argmax())); far = np.minimum(far, np.linalg.norm(hang-hang[some[-1]], axis=1))
head = dict(points=N, corners=len(of), triangles=len(index), lies=len(lies), step=STEP, off=OFF, thick=its['thick'], tone=[round(float(v), 5) for v in top], inside=[round(float(v), 5) for v in linear(it['looks']['lining'])], long=round(float(np.ptp(hang[:,1])), 3), flies=[[round(math.radians(a), 4) for a in fall[:4]] for fall in it['falls']], some=some, sewn=[len(parts), len(lists)])
size = pack(f'{folder}/solid-{what}.bin', head, whole_(hang, STEP), *[whole_(p, STEP) for p in lies], of[N:,None], square(uv), index.reshape(-1, 1), parts, lists.reshape(-1, 1)); say('DONE', size//1024, 'and', os.path.getsize(f'{folder}/solid-{what}.webp')//1024, 'KB')
