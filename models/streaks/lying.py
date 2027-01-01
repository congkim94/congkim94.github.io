"""All the pictures of things that lie on the floor in one, with their shadows, and where each of them is in it.
python lying.py <folder with name_angle.png and name_angle_shade.png> <folder for the pictures> <folder for the scripts>. PX: as they were drawn.
Each of the CLOTHES that are in the folder has a picture of its own, and a script with all of them. Those also have some of what happens until they lie there,
name_angle@milliseconds.png, drawn with only LESS of the PX, and name_angle.npz from clothes_moves.py."""
import sys, glob, os, re, json, math, base64, numpy as np
from PIL import Image, ImageEnhance
from clothes import moments
src, out, js = sys.argv[1:4]
CLOTHES = dict(bomber=1.03, pants=1.08, blazer=.85, shirt=1.04) # how long the longer side of their front is, m
PX = dict(racket=376, tabi=200, sony=216, macbook=256, passport=108, pixel=120, **{name: 600 for name in CLOTHES}); GAP, LESS = 2, .5
NEED = dict(sony=132, macbook=212, passport=88, pixel=104) # how large the page shows them at most. What was drawn larger is made as small as that
TONE = dict(tabi=1.25, sony=1.12, racket=1.14, macbook=.95) # so that they are as bright as their front, which they take the place of
ACROSS, DOWN = 8, 7 # the net over a picture of clothes that says where each part of it goes
def toned(im, name): a = im.getchannel("A"); im = ImageEnhance.Brightness(im.convert("RGB")).enhance(TONE.get(name.split("-")[0], 1)); im.putalpha(a); return im
def cropped(im, least=6): box = im.getchannel("A").point(lambda a: 255 if a > least else 0).getbbox(); return im.crop(box), box
def packed(cuts, wide, file, quality=80):
    """in rows, the high ones first"""
    x = y = high = 0; cuts.sort(key=lambda c: -c[0].height); sheet = Image.new("RGBA", (wide, 9000))
    for im, pose, what in cuts:
        if x + im.width > wide: x, y, high = 0, y + high + GAP, 0
        sheet.paste(im, (x, y)); pose[what] = [x, y, *im.size]; x += im.width + GAP; high = max(high, im.height)
    sheet = sheet.crop((0, 0, wide, y + high)); sheet.save(f"{out}/{file}.webp", quality=quality, alpha_quality=quality, method=6); print(file, sheet.size, os.path.getsize(f"{out}/{file}.webp") // 1024, "KB")
def moves(takes, falls, scale):
    """Where the parts of each picture are in the next one, and where they were in the one before: on a net of points over it, px in LESS of the size, in base64.
    takes: of each, where the middle of the floor is in it, its size, px, and how much of the size it has."""
    places, seen = falls["places"] * scale, falls["seen"]
    def net(k, to):
        (mx, my), (w, h), part = takes[k]; on = seen[k]; here, goes = places[k][on] * part + (mx, my), (places[to][on] - places[k][on]) * LESS; cell = max(w / ACROSS, h / DOWN)
        points = np.array([(i / ACROSS * w, j / DOWN * h) for j in range(DOWN + 1) for i in range(ACROSS + 1)]); far = ((points[:, None] - here[None]) ** 2).sum(2); much = 1 / (far + (.3 * cell) ** 2) ** 2
        ways = ((much[:, :, None] * goes[None]).sum(1) / much.sum(1)[:, None]).reshape(DOWN + 1, ACROSS + 1, 2); points = points.reshape(DOWN + 1, ACROSS + 1, 2) * LESS / part
        for _ in range(60): # where the net would fold over, or nearly, it is made even
            at = points + ways; worst = np.ones((DOWN + 1, ACROSS + 1))
            for (a, b), (c, d) in (((0, 1), (1, 0)), ((0, -1), (-1, 0)), ((0, 1), (-1, 0)), ((0, -1), (1, 0))): # each corner of each cell
                for j in range(DOWN + 1):
                    for i in range(ACROSS + 1):
                        p, q = (j + a, i + b), (j + c, i + d)
                        if not (0 <= p[0] <= DOWN and 0 <= p[1] <= ACROSS and 0 <= q[0] <= DOWN and 0 <= q[1] <= ACROSS): continue
                        size = lambda some: np.cross(some[p] - some[j, i], some[q] - some[j, i]); now = size(at) / size(points)
                        for one in (p, q, (j, i)): worst[one] = min(worst[one], now)
            bad = worst < .25
            if not bad.any(): break
            wide = np.pad(ways, ((1, 1), (1, 1), (0, 0)), mode="edge"); even = (wide[:-2, 1:-1] + wide[2:, 1:-1] + wide[1:-1, :-2] + wide[1:-1, 2:]) / 4; ways = np.where(bad[..., None], ways * .5 + even * .5, ways)
        return base64.b64encode(np.clip(np.round(ways), -127, 127).astype("int8").tobytes()).decode()
    return [dict(**({"on": net(k, k + 1)} if k + 1 < len(takes) else {}), **({"back": net(k, k - 1)} if k else {})) for k in range(len(takes))]
cuts, all_ = {}, {}
for path in sorted(glob.glob(f"{src}/*_shade.png")):
    name, turn, after = re.match(r"([a-z-]+)_(-?[\d.]+)(?:@(\d+))?_shade", os.path.basename(path)).groups(); isCloth = name in CLOTHES; some = cuts.setdefault(name if isCloth else "", [])
    if after: continue
    own, shade = toned(Image.open(path.replace("_shade", "")).convert("RGBA"), name), Image.open(path).convert("RGBA"); less = NEED.get(name, PX[name.split("-")[0]]) / PX[name.split("-")[0]]
    if less < 1: own, shade = (im.convert("RGBa").resize([round(v * less) for v in im.size], Image.LANCZOS).convert("RGBA") for im in (own, shade))
    mid = own.width / 2; own, box = cropped(own); half, under = cropped(shade.resize([v // 2 for v in shade.size], Image.BOX), 5)
    pose = dict(angle=round(math.radians(float(turn)), 3), middle=[round(mid - box[0], 1), round(mid - box[1], 1)], under=[round(mid / 2 - under[0], 1), round(mid / 2 - under[1], 1)])
    all_.setdefault(name, []).append(pose); some += [(own, pose, "at"), (half, pose, "shade")]
    if not isCloth: continue
    falls, takes = np.load(f"{src}/{name}_{turn}.npz"), []; pose["feet"] = (falls["feet"] / CLOTHES[name]).round(3).tolist(); pose["comes"] = []
    for one in sorted((p for p in glob.glob(f"{src}/{name}_{turn}@*.png") if "shade" not in p), key=lambda p: int(re.search(r"@(\d+)", p)[1])):
        im = toned(Image.open(one).convert("RGBA"), name); mid = im.width / 2; im, box = cropped(im); take = dict(after=int(re.search(r"@(\d+)", one)[1]) / 1000, middle=[round(mid - box[0], 1), round(mid - box[1], 1)])
        pose["comes"].append(take); takes.append((take["middle"], im.size, LESS)); some.append((im, take, "at"))
    for take, how in zip((*pose["comes"], pose), moves([*takes, (pose["middle"], own.size, 1)], falls, PX[name] / CLOTHES[name])): take.update(how)
def row(name): settles = f" settles: {moments(name)[1]}," if name in CLOTHES else ""; return f'\t"{name}": {{ dots: {NEED.get(name, PX[name.split("-")[0]])},{settles} poses: {json.dumps(sorted(all_[name], key=lambda p: p["angle"]))} }},'
hard, soft = ([name for name in sorted(all_) if (name in CLOTHES) == k] for k in (False, True))
if hard:
    packed(cuts[""], 1240, "lying")
    open(f"{js}/lying.js", "w").write("""// Made by models/streaks/lying.py: how things look when they lie on the floor. All of that is in one picture, assets/images/streaks/lying.webp.
// dots: px of it that the longer side of a thing has, seen from its front. angle: how it is turned, at: where it is in the picture (x, y, width and
// height), and middle: where in there the middle of the floor under it is. shade and under: the same for its shadow, which is half as large.
export const lying = {
""" + "\n".join(map(row, hard)) + "\n};\n")
if soft:
    for name in soft: packed(cuts[name], 1000, f"lying-{name}", 66)
    open(f"{js}/clothes.js", "w").write("""// Made by models/streaks/lying.py: the same as in lying.js for clothes, which crumple when they come down. Each has a picture of its own, lying-….webp.
// comes: what it looks like so many seconds after it touched the floor, in LESS of the size. Each part of such a picture goes on to another place in the next
// one, and comes from one in that before: on and back have that for a net of points over it, ACROSS and DOWN, as px of LESS of the size, x and y, a byte each.
// settles: how many seconds it takes until it lies there. feet: the circles that it covers on the floor in the end: to the side from the middle of its front, to the back, and their radius, in parts of its longer side.
export const LESS = """ + str(LESS) + f", ACROSS = {ACROSS}, DOWN = {DOWN};\n" + """export const clothes = {
""" + "\n".join(map(row, soft)) + "\n};\n")
