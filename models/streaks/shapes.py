"""From the pictures: smaller files for the page, and the circles that each object is made of when things bump into each other.
python shapes.py <folder> <folder for the pictures> <the script to write> <names>: only those are made anew, and the rest of the script stays."""
import sys, re, json, numpy as np
from PIL import Image
from rounds import rounds
src, out, js, *some = sys.argv[1:]
NAMES = some or "ball racket macbook pixel boot passport aer suitcase cap roller bike manta tabi sony".split()
rows = []
for name in NAMES:
    im = Image.open(f"{src}/{name}.png").convert("RGBA"); im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    im.save(f"{out}/{name}.webp", quality=86, alpha_quality=92, method=6)
    size = max(im.size); small = im.resize([max(1, round(v * 200 / size)) for v in im.size])
    shape, middle = rounds(np.array(small)[..., 3] > 110, 200, 1 if name == "ball" else 21); shape.update(box=[round(v / size, 3) for v in im.size], middle=[round(float(v) / 200, 3) for v in middle])
    rows.append(f"\t{name}: {{ {', '.join(f'{k}: {json.dumps(v)}' for k, v in shape.items())} }},"); print(name, im.size, len(shape["circles"]))
if some: # into what is there
    there = re.findall(r"^\t\w+: .*$", open(js).read(), re.M); named = lambda row: row.split(":")[0].strip(); new = {named(row): row for row in rows}; rows = [new.pop(named(row), row) for row in there] + [*new.values()]
open(js, "w").write("""// Made by models/streaks/shapes.py from the pictures in assets/images/streaks. Everything is in parts of the longer side:
// box is the picture, middle its center of mass in it, body its area, turn how hard it is to turn, and circles (x and y
// from the middle, and radius) are what it is made of when it bumps into something.
export const shapes = {
""" + "\n".join(rows) + "\n};\n")
