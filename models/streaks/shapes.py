"""From the pictures: smaller files for the page, and the circles that each object is made of when things bump into each other.
python shapes.py <folder> <folder for the pictures> <the script to write> <names>: only those are made anew, and the rest of the script stays."""
import sys, re, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import ConvexHull
src, out, js, *some = sys.argv[1:]
NAMES = some or "ball racket macbook pixel boot passport aer suitcase cap roller bike manta tabi sony shirt bomber pants blazer".split()
CLOTHES = "bomber pants blazer shirt".split()
MOST = dict(bomber=600, pants=600, blazer=500) # px, those that are drawn larger than they are needed
rows = []
for name in NAMES:
    im = Image.open(f"{src}/{name}.png").convert("RGBA"); im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    if max(im.size) > MOST.get(name, 9999): part = MOST[name] / max(im.size); im = im.convert("RGBa").resize([round(v * part) for v in im.size], Image.LANCZOS).convert("RGBA")
    im.save(f"{out}/{name}.webp", quality=86, alpha_quality=92, method=6)
    size = max(im.size); small = im.resize([max(1, round(v * 200 / size)) for v in im.size])
    full = np.pad(nd.binary_fill_holes(np.array(small)[..., 3] > 110), 2)
    ys, xs = np.nonzero(full); mx, my = xs.mean(), ys.mean(); turn = float(((xs - mx) ** 2 + (ys - my) ** 2).mean()) / 200 ** 2
    far = nd.distance_transform_edt(full); rim = full & ~nd.binary_erosion(full, iterations=2); left = full.copy(); circles = []
    Y, X = np.mgrid[:full.shape[0], :full.shape[1]]
    for _ in range(1 if name == "ball" else 21):
        best = None
        for y, x in zip(*np.nonzero(far > 2.6)):
            if (y + x) % 2 or (y % 2): continue
            r = far[y, x]; y0, y1, x0, x1 = int(max(y - r, 0)), int(y + r + 2), int(max(x - r, 0)), int(x + r + 2)
            inside = (X[y0:y1, x0:x1] - x) ** 2 + (Y[y0:y1, x0:x1] - y) ** 2 <= r * r
            gain = (left[y0:y1, x0:x1] & inside).sum() / (24 if len(circles) < 5 else 90) + (left & rim)[y0:y1, x0:x1][inside].sum()
            if best is None or gain > best[0]: best = (gain, x, y, r, (slice(y0, y1), slice(x0, x1)), inside)
        if best is None or best[0] < 6: break
        _, x, y, r, where, inside = best; left[where] &= ~inside; circles.append([round((x - mx) / 200, 3), round((y - my) / 200, 3), round(r / 200, 3)])
    w, h = im.size
    # Clothes touch the floor with their hem, and that exactly.
    edge = np.c_[xs, ys][ConvexHull(np.c_[xs, ys]).vertices] if name in CLOTHES else []; hull = f", hull: {json.dumps([[round(float(x - mx) / 200, 3), round(float(y - my) / 200, 3)] for x, y in edge])}" if name in CLOTHES else ""
    rows.append(f'\t{name}: {{ box: [{round(w/size,3)}, {round(h/size,3)}], middle: [{round((mx-2)/200,3)}, {round((my-2)/200,3)}], body: {round(full.sum()/200**2,3)}, turn: {round(turn,4)}, circles: {json.dumps(circles)}{hull} }},')
    print(name, im.size, len(circles), "left", int((left & rim).sum()), "of", int(rim.sum()))
if some: # into what is there
    there = re.findall(r"^\t\w+: .*$", open(js).read(), re.M); named = lambda row: row.split(":")[0].strip(); new = {named(row): row for row in rows}; rows = [new.pop(named(row), row) for row in there] + [*new.values()]
open(js, "w").write("// Made by models/streaks/shapes.py from the pictures in assets/images/streaks. Everything is in parts of the longer side:\n// box is the picture, middle its center of mass in it, body its area, turn how hard it is to turn, and circles (x and y\n// from the middle, and radius) are what it is made of when it bumps into something. hull: the corners around clothes.\nexport const shapes = {\n" + "\n".join(rows) + "\n};\n")
