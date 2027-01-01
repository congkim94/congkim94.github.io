"""Where each place of the front of a thing is in the picture of how it lies on the floor, so that the page can turn the one into the other while it falls over.
It is the way that brings their outlines together best. python onto.py <folder of the pictures> <folder of the scripts>: after shapes.py and lying.py."""
import sys, re, json, math, numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.optimize import minimize
src, js = sys.argv[1:3]; TILT = .55; N = 72 # see floor.js, and how many places are compared, in a row
shapes = {m[1]: (json.loads(m[2]), json.loads(m[3])) for m in re.finditer(r"^\t(\w+): \{ box: (\[.*?\]), middle: (\[.*?\])", open(f"{js}/shapes.js").read(), re.M)}
text = open(f"{js}/lying.js").read(); sheet = np.asarray(Image.open(f"{src}/lying.webp").convert("RGBA"))[..., 3] / 255.
def fit(name, dots, pose):
    own = name.split("-")[0]; (w, h), (mx, my) = shapes[own]; x, y, wide, high = pose["at"]; lies = sheet[y:y + high, x:x + wide]; front = np.asarray(Image.open(f"{src}/{own}.webp").convert("RGBA"))[..., 3] / 255.; flip = -1 if name != own else 1
    c, s = math.cos(pose["angle"]), math.sin(pose["angle"]); U, V = np.meshgrid((np.arange(N) + .5) / N * 1.3 - .15, (np.arange(N) + .5) / N * 1.3 - .15); start = np.array([w * c * flip, w * s * flip * TILT, -h * s, h * c * TILT, 0, 0]) * dots
    start[4:] = np.array(pose["middle"]) - (mx * c * flip - my * s) * dots * np.array([1, 0]) - (mx * s * flip + my * c) * dots * TILT * np.array([0, 1]); start = start / np.array([wide, high] * 3)
    def off(p, a, b): # a: the front, b: how it lies, both soft
        M = np.linalg.inv(np.array([[p[0], p[2]], [p[1], p[3]]])); q = np.stack([U - p[4], V - p[5]]); u, v = M[0, 0] * q[0] + M[0, 1] * q[1], M[1, 0] * q[0] + M[1, 1] * q[1]
        return ((nd.map_coordinates(a, [v * a.shape[0] - .5, u * a.shape[1] - .5], order=1) - nd.map_coordinates(b, [V * b.shape[0] - .5, U * b.shape[1] - .5], order=1)) ** 2).mean()
    p = start
    for soft in (.05, .02, .006): a, b = (nd.gaussian_filter(np.pad(im, 0), soft * max(im.shape)) for im in (front, lies)); p = minimize(off, p, args=(a, b), method="Powell", options=dict(maxiter=40, xtol=1e-4, ftol=1e-7)).x
    a, b = front, lies; print(name, round(math.degrees(pose["angle"])), "before", round(off(start, a, b), 4), "after", round(off(p, a, b), 4), "of", round(float((b ** 2).mean()), 3)); return [round(float(v), 4) for v in p]
def row(m):
    poses = json.loads(m[3])
    for pose in poses: pose["onto"] = fit(m[1], float(m[2]), pose)
    return f'\t"{m[1]}": {{ dots: {m[2]}, poses: {json.dumps(poses)} }},\n'
text = re.sub(r'^\t"([\w-]+)": \{ dots: ([\d.]+), poses: (\[.*?\]) \},\n', row, text, flags=re.M)
if "onto:" not in text: text = text.replace("export const lying", "// onto: where a place of its front is in there, both 0 to 1 (onto.py).\nexport const lying", 1)
open(f"{js}/lying.js", "w").write(text)
