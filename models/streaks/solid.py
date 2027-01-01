"""One of the hard things as a light model for computers, where they are drawn live and lean on each other (solid/ in home-streaks).
OUT=<folder> python solid.py <name>

It makes two files. solid-<name>.webp has four pictures of its surface in one: its color, which way each place of it faces, how deep it
lies, how rough it is and how much of a metal, and then how much varnish is on it, if there is anything of it at all, and how much fuzz it has. solid-<name>.bin is its net, and the simple round shapes
that it bumps into others with. Both are in meters, with 0 in the middle of it. x goes to the right, y up, and z to the front, as in its model."""
import sys, os, gzip, json, math, runpy, struct, time
import numpy as np
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
name = sys.argv[1]

# How long the longer side of its picture is, cm (THINGS in things.js). Then how many triangles it gets, how large each of its pictures is, px,
# how fine the net is that it is cut from, in parts of its longest side, and how closely the shapes follow it, 0 to 1: the smaller, the closer.
LONG, MANY, SIZE, FINE, CLOSE = dict(
	ball=(6.7, 900, 128, 90, 1), passport=(12.6, 500, 256, 220, 1), pixel=(14.75, 900, 256, 240, 1), macbook=(30.5, 1200, 512, 260, 1),
	suitcase=(72.4, 4600, 1024, 150, .12), aer=(56.5, 3800, 1024, 150, .2), roller=(34.5, 1600, 512, 100, 1), racket=(68.4, 3600, 512, 420, .1),
	boot=(27.5, 3800, 512, 170, .09), tabi=(29, 3200, 512, 150, .1), cap=(25.5, 3200, 512, 160, .1), sony=(19.2, 3000, 512, 110, .07), manta=(20, 2200, 256, 170, .1),
)[name]
FINER = 2 # its pictures are made so many times as large first, or their edges would be rough

import bpy, bmesh
import kit

began = time.time()
def say(*all_): print(name, *all_, f'{time.time() - began:.0f} s', flush=True)

# --- The model, as it is before it is turned for its picture
root = []
def group(rot, scale=1, at=(0, 0, 0)):
	empty = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(empty)
	for one in list(bpy.context.scene.objects):
		if one != empty and one.parent is None and one.type not in ('LIGHT', 'CAMERA'): one.parent = empty
	empty.rotation_euler = [math.radians(a) for a in rot]; root.append(empty); return empty
shot = {}
def shoot(_, key=1, pad=1, rim=1): shot.update(key=key, rim=rim); raise SystemExit
kit.group, kit.shoot = group, shoot
sys.argv = [name]
try: runpy.run_path(f'{HERE}/{name}.py', run_name='__main__')
except SystemExit: pass
lo, hi = kit.bounds(); scale = LONG / 100 / max(hi.x - lo.x, hi.y - lo.y) # meters to a unit of the model
for one in root: one.rotation_euler = (0, 0, 0)
bpy.context.view_layer.update()
scene, graph = bpy.context.scene, bpy.context.evaluated_depsgraph_get()

def select(*some):
	bpy.ops.object.select_all(action='DESELECT')
	for one in some: one.select_set(True)
	bpy.context.view_layer.objects.active = some[0]
def joined(parts, called, isClosed=False):
	"""all of them as one net, as fine as they are drawn. isClosed: what is open below, where nobody looks, gets a bottom"""
	made = []
	for one in parts:
		net = bpy.data.meshes.new_from_object(one.evaluated_get(graph)); net.transform(one.matrix_world)
		if not net.materials and one.data.materials: net.materials.append(one.data.materials[0])
		cut = bmesh.new(); cut.from_mesh(net); bmesh.ops.remove_doubles(cut, verts=cut.verts, dist=1e-5)
		ends = [edge for edge in cut.edges if edge.is_boundary]
		if not ends and cut.calc_volume(signed=True) < 0: net.flip_normals() # some of them are inside out
		if ends and isClosed: bmesh.ops.holes_fill(cut, edges=ends, sides=0); bmesh.ops.triangulate(cut, faces=cut.faces); cut.to_mesh(net)
		cut.free()
		made.append(bpy.data.objects.new(called, net)); bpy.context.collection.objects.link(made[-1])
	select(*made)
	if len(made) > 1: bpy.ops.object.join()
	return bpy.context.object
def corners(net):
	at = np.empty(len(net.vertices) * 3, 'f4'); net.vertices.foreach_get('co', at); return at.reshape(-1, 3)
def faces(net):
	net.calc_loop_triangles(); all_ = np.empty(len(net.loop_triangles) * 3, 'i4'); net.loop_triangles.foreach_get('vertices', all_); return all_.reshape(-1, 3)

def cut_out(one):
	"""what can't be seen of a flat picture, such as around a sticker, is cut off"""
	links = [node for slot in one.material_slots for node in slot.material.node_tree.nodes if node.type == 'TEX_IMAGE' and node.outputs['Alpha'].links]
	if not links: return False
	picture = links[0].image; wide, high = picture.size; seen = np.array(picture.pixels[:], 'f4').reshape(high, wide, 4)[..., 3]
	cut = bmesh.new(); cut.from_mesh(one.data); bmesh.ops.subdivide_edges(cut, edges=cut.edges, cuts=360, use_grid_fill=True); uv = cut.loops.layers.uv.active; gone = []
	for face in cut.faces:
		u, v = [sum(loop[uv].uv[k] for loop in face.loops) / len(face.loops) for k in (0, 1)]
		if seen[min(int(v * high), high - 1), min(int(u * wide), wide - 1)] < .5: gone.append(face)
	bmesh.ops.delete(cut, geom=gone, context='FACES'); cut.to_mesh(one.data); cut.free()
	for node in links:
		for link in list(node.outputs['Alpha'].links): node.id_data.links.remove(link)
	return True

parts = [one for one in scene.objects if one.type in ('MESH', 'CURVE', 'FONT') and not one.hide_render]
strings = [one for one in parts if name == 'racket' and one.name.split('.')[0] == 's'] # they are too thin for a net. They get a picture that one can see through
parts = [one for one in parts if one not in strings]
thin = [one for one in parts if one.type == 'MESH' and cut_out(one)]
graph.update()
fine = joined(parts, 'fine'); body = joined([one for one in parts if one not in thin], 'body', True)
strung = joined(strings, 'strings') if strings else None
for one in list(scene.objects):
	if one not in (fine, body, strung): bpy.data.objects.remove(one, do_unlink=True)
at = corners(fine.data); middle = (at.min(0) + at.max(0)) / 2; size = np.ptp(at, 0)
say('the model', len(fine.data.polygons), 'faces,', 'cm', (size * scale * 100).round(1))

# --- Its net: first one all around it, then as few triangles of that as will do
cell = size.max() / FINE
around = body.modifiers.new('around', 'REMESH'); around.mode = 'VOXEL'; around.voxel_size = cell; around.adaptivity = 0
select(body); bpy.ops.object.modifier_apply(modifier='around')
whole = corners(body.data).copy()
# What is empty inside of it has a net of its own, which nobody sees. That one is inside out, so it takes up less than nothing. And what is as small
# as a stitch or a letter is only in its pictures.
from scipy import ndimage
from scipy.sparse import coo_matrix, csgraph
index = faces(body.data); _, which = csgraph.connected_components(coo_matrix((np.ones(len(index) * 2), (index[:, [0, 1]].ravel(), index[:, [1, 2]].ravel())), (len(whole),) * 2), directed=False)
much = np.bincount(which[index[:, 0]], np.einsum('ij,ij->i', whole[index[:, 0]], np.cross(whole[index[:, 1]], whole[index[:, 2]]))); each = np.arange(which.max() + 1); long = np.max([ndimage.maximum(one, which, each) - ndimage.minimum(one, which, each) for one in whole.T], 0); seen = (much > 0)[which] & (long > size.max() * .08)[which]
cut = bmesh.new(); cut.from_mesh(body.data); cut.verts.ensure_lookup_table(); bmesh.ops.delete(cut, geom=[cut.verts[k] for k in np.flatnonzero(~seen)], context='VERTS'); cut.to_mesh(body.data); cut.free(); whole = whole[seen]
fewer = body.modifiers.new('fewer', 'DECIMATE'); fewer.ratio = min(1, MANY / len(faces(body.data))); bpy.ops.object.modifier_apply(modifier='fewer')
shape = corners(body.data).astype('f8'), faces(body.data)
import xatlas
room = 1 if not strung else .5 # the strings have one half of the picture
charts = xatlas.ChartOptions(); charts.max_iterations = 4; charts.max_cost = 10; charts.normal_deviation_weight = 1; charts.normal_seam_weight = 1 # a few large pieces. Between them is enough room, or their edges would show from further away
packing = xatlas.PackOptions(); packing.resolution = SIZE; packing.padding = max(4, SIZE // 128); packing.bruteForce = True
atlas = xatlas.Atlas(); atlas.add_mesh(corners(body.data), faces(body.data).astype('u4')); atlas.generate(charts, packing)
of, index, uv = atlas[0]; points = corners(body.data)[of]; index = index.astype('i4')
assert atlas.atlas_count == 1, 'it needs more than one picture'
say('a net of', len(points), 'points and', len(index), 'triangles in', atlas.chart_count, 'pieces, which take', f'{atlas.utilization * 100:.0f} % of the picture,')

def net_of(called, at, index, uv):
	net = bpy.data.meshes.new(called); net.from_pydata(at.tolist(), [], index.tolist()); layer = net.uv_layers.new(name='UVMap'); layer.data.foreach_set('uv', uv[index.ravel()].astype('f4').ravel())
	net.polygons.foreach_set('use_smooth', [True] * len(net.polygons)); made = bpy.data.objects.new(called, net); bpy.context.collection.objects.link(made); return made
bpy.data.objects.remove(body, do_unlink=True)
low = net_of('low', points, index, uv)

# --- What its surface is like, place by place
wide = SIZE * FINER; scene.cycles.use_denoising = False
blank = bpy.data.materials.new('blank'); blank.use_nodes = True; low.data.materials.append(blank); target = blank.node_tree.nodes.new('ShaderNodeTexImage'); blank.node_tree.nodes.active = target
bake = scene.render.bake; bake.use_selected_to_active = True; bake.cage_extrusion = cell * 1.5; bake.max_ray_distance = cell * 4; bake.margin = 0; bake.normal_space = 'OBJECT'
def picture(kind, samples=1):
	image = bpy.data.images.new('baked', wide, wide, float_buffer=True); image.colorspace_settings.name = 'Non-Color'; target.image = image; scene.cycles.samples = samples
	fine.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low; bpy.ops.object.bake(type=kind)
	seen = np.empty(wide * wide * 4, 'f4'); image.pixels.foreach_get(seen); bpy.data.images.remove(image); return seen.reshape(wide, wide, 4)[..., :3]
def told(what):
	"""one of the values of its materials, as if it was light"""
	undo = []
	for made in {slot.material for slot in fine.material_slots if slot.material}:
		tree = made.node_tree; out = next(node for node in tree.nodes if node.type == 'OUTPUT_MATERIAL'); main = next(node for node in tree.nodes if node.type == 'BSDF_PRINCIPLED')
		glow = tree.nodes.new('ShaderNodeEmission'); was = out.inputs[0].links[0].from_socket
		if what is None: glow.inputs[0].default_value = (1, 1, 1, 1)
		elif main.inputs[what].links: tree.links.new(main.inputs[what].links[0].from_socket, glow.inputs[0])
		else: value = main.inputs[what].default_value; glow.inputs[0].default_value = tuple(value) if hasattr(value, '__len__') else (value, value, value, 1)
		tree.links.new(glow.outputs[0], out.inputs[0]); undo.append((tree, was, out, glow))
	seen = picture('EMIT', 4)
	for tree, was, out, glow in undo: tree.links.new(was, out.inputs[0]); tree.nodes.remove(glow)
	return seen
found = told(None)[..., 0] > .5 # where there is something of it
def smaller(seen):
	"""half as large, without what is empty, and that gets the color of what is next to it"""
	some = found.reshape(SIZE, FINER, SIZE, FINER).sum((1, 3)); all_ = (seen * found[..., None]).reshape(SIZE, FINER, SIZE, FINER, -1).sum((1, 3)) / np.maximum(some, 1)[..., None]
	near = ndimage.distance_transform_edt(some == 0, return_distances=False, return_indices=True); return all_[tuple(near)]
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
color = srgb(smaller(told('Base Color')))
faced = smaller(picture('NORMAL', 4) * 2 - 1); faced = faced / np.maximum(np.linalg.norm(faced, axis=-1, keepdims=True), 1e-6) * .5 + .5
scene.world.light_settings.distance = size.max() * .22
deep = ndimage.gaussian_filter(smaller(picture('AO', 8)), (.7, .7, 0))[..., 0]
surface = np.dstack([deep, smaller(told('Roughness'))[..., 0], smaller(told('Metallic'))[..., 0]])
coat, sheen = [smaller(told(f'{one} Weight'))[..., 0] for one in ('Coat', 'Sheen')]; more = np.dstack([coat, np.ones_like(coat), sheen])
say('its surface')

# --- The strings of the racket: two triangles with a picture that has holes, see strings() for where that goes
seen_through = 0
if strung:
	at = corners(strung.data); (left, low_, _), (right, top, _) = at.min(0), at.max(0); high = SIZE; across = round(SIZE * (right - left) / (top - low_)) # as large as the other picture, next to it
	camera = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(camera); scene.camera = camera; camera.data.type = 'ORTHO'; camera.data.ortho_scale = max(right - left, top - low_)
	camera.location = ((left + right) / 2, (low_ + top) / 2, 9); fine.hide_render = low.hide_render = True; scene.render.resolution_x, scene.render.resolution_y = across, high
	for made in {slot.material for slot in strung.material_slots if slot.material}:
		tree = made.node_tree; out = next(node for node in tree.nodes if node.type == 'OUTPUT_MATERIAL'); glow = tree.nodes.new('ShaderNodeEmission'); glow.inputs[0].default_value = next(node for node in tree.nodes if node.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value; tree.links.new(glow.outputs[0], out.inputs[0])
	scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'; scene.cycles.samples = 64; scene.render.filepath = f'{kit.OUT}/_strings.png'; bpy.ops.render.render(write_still=True)
	from PIL import Image
	strings_ = np.array(Image.open(scene.render.filepath).convert('RGBA')).astype('f4')[::-1] / 255; os.remove(scene.render.filepath)
	pad = np.zeros((SIZE, SIZE, 4), 'f4'); pad[:, :across] = strings_
	tone = pad[..., :3]; some = pad[..., 3] > .1; near = ndimage.distance_transform_edt(~some, return_distances=False, return_indices=True); tone = tone[tuple(near)]
	beside = lambda a, value: np.concatenate([a, np.broadcast_to(np.asarray(value, 'f4'), (SIZE, SIZE, a.shape[-1]))], 1)
	color = np.concatenate([color, tone], 1); faced = beside(faced, (.5, .5, 1)); surface = beside(surface, (1, .4, 0)); more = np.concatenate([more, np.dstack([pad[..., 3] * 0, pad[..., 3], pad[..., 3] * 0])], 1)
	uv = uv * (.5, 1); first = len(points); end = .5 + .5 * across / SIZE
	points = np.r_[points, [[left, low_, 0], [right, low_, 0], [right, top, 0], [left, top, 0]]]; uv = np.r_[uv, [[.5, 0], [end, 0], [end, 1], [.5, 1]]]
	index = np.r_[index, [[first, first + 1, first + 2], [first, first + 2, first + 3]]]; seen_through = 2
	say('its strings')

# --- The shapes it bumps into others with: as few round ones as follow it closely enough
import coacd
from scipy.spatial import ConvexHull
coacd.set_log_level('error')
def hull(at, most):
	"""the corners of the shape around them, and no more than so many: those that stand out the most"""
	at = at[ConvexHull(at).vertices]
	if len(at) <= most: return at
	ways = np.array([(math.sqrt(1 - z * z) * math.cos(k * 2.399963), math.sqrt(1 - z * z) * math.sin(k * 2.399963), z) for k in range(most * 3) for z in [1 - (2 * k + 1) / (most * 3)]]); kept = list(dict.fromkeys((at @ ways.T).argmax(0)))
	at = at[kept]
	while len(at) > most: # the one that is missed the least
		far = [ConvexHull(np.delete(at, k, 0)).volume for k in range(len(at))]; at = np.delete(at, int(np.argmax(far)), 0)
	return at
def shapes():
	if CLOSE == 1: return [whole]
	return [np.array(one) for one, _ in coacd.run_coacd(coacd.Mesh(*shape), threshold=CLOSE, max_convex_hull=12, preprocess_resolution=40, seed=1)]
thick = lambda one: np.ptp(one @ np.linalg.svd(one - one.mean(0), full_matrices=False)[2].T, 0).min()
hulls = [hull(one, 40 if CLOSE == 1 else 28) for one in map(lambda one: np.asarray(one, 'f8'), shapes()) if len(one) > 3 and thick(one) > cell] # nothing as thin as a leaf
say(len(hulls), 'shapes of', [len(one) for one in hulls], 'corners')

# --- Both files
place = lambda at: (np.asarray(at) - middle) * scale
points = place(points); reach = float(np.abs(points).max()); order = np.argsort(index[:len(index) - seen_through].min(1), kind='stable'); index[:len(order)] = index[order]
def split(numbers):
	"""as what is different from the one before, and all the low bytes first: so they take less room"""
	moved = np.diff(numbers, axis=0, prepend=numbers[:1] * 0).T.ravel().astype('<i8') & 65535; return (moved & 255).astype('u1').tobytes() + (moved >> 8).astype('u1').tobytes()
head = dict(points=len(points), triangles=len(index), through=seen_through, reach=round(reach, 5), size=[round(float(one), 4) for one in size * scale], key=shot['key'], rim=shot['rim'], **({'round': name} if name in ('ball', 'roller') else {}), # what rolls
	hulls=[[round(float(one), 4) for one in place(part).ravel()] for part in hulls])
text = json.dumps(head, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
body_ = struct.pack('<I', len(text)) + text + split(np.round(points / reach * 32767).astype('i8')) + split(np.round(np.c_[uv[:, 0], 1 - uv[:, 1]] * 65535).astype('i8')) + split(index.reshape(-1, 1).astype('i8'))
with open(f'{kit.OUT}/solid-{name}.bin', 'wb') as file: file.write(gzip.compress(body_, 9, mtime=0))
from PIL import Image
byte = lambda a: (np.clip(a, 0, 1) * 255).round().astype('u1')[::-1]
sheet = np.concatenate([np.concatenate([byte(color), byte(faced)], 1), np.concatenate([byte(surface), byte(more)], 1)], 0)
Image.fromarray(sheet).save(f'{kit.OUT}/solid-{name}.webp', quality=84, method=6)
say('DONE', os.path.getsize(f'{kit.OUT}/solid-{name}.bin') // 1024, 'and', os.path.getsize(f'{kit.OUT}/solid-{name}.webp') // 1024, 'KB')
