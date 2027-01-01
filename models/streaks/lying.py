"""All the pictures of things that lie on the floor in one, with their shadows, and where each of them is in it.
python lying.py <folder with name_angle.png and name_angle_shade.png> <folder for the pictures> <folder for the scripts>. PX: as they were drawn."""
import sys, glob, os, re, json, math
from PIL import Image, ImageEnhance
src, out, js = sys.argv[1:4]
PX = dict(racket=376, racket_black=376, tabi=200, sony=216, macbook=256, passport=108, pixel=120); GAP = 2
NEED = dict(sony=132, macbook=212, passport=88, pixel=104) # how large the page shows them at most. What was drawn larger is made as small as that
TONE = dict(tabi=1.25, sony=1.12, racket=1.14, racket_black=1.14, macbook=.95) # so that they are as bright as their front, which they take the place of
def toned(im, name): a = im.getchannel("A"); im = ImageEnhance.Brightness(im.convert("RGB")).enhance(TONE.get(name.split("-")[0], 1)); im.putalpha(a); return im
def cropped(im, least=6): box = im.getchannel("A").point(lambda a: 255 if a > least else 0).getbbox(); return im.crop(box), box
def packed(cuts, wide, file, quality=80):
    """in rows, the high ones first"""
    x = y = high = 0; cuts.sort(key=lambda c: -c[0].height); sheet = Image.new("RGBA", (wide, 9000))
    for im, pose, what in cuts:
        if x + im.width > wide: x, y, high = 0, y + high + GAP, 0
        sheet.paste(im, (x, y)); pose[what] = [x, y, *im.size]; x += im.width + GAP; high = max(high, im.height)
    sheet = sheet.crop((0, 0, wide, y + high)); sheet.save(f"{out}/{file}.webp", quality=quality, alpha_quality=quality, method=6); print(file, sheet.size, os.path.getsize(f"{out}/{file}.webp") // 1024, "KB")
cuts, all_ = [], {}
for path in sorted(glob.glob(f"{src}/*_shade.png")):
    name, turn = re.match(r"([a-z_-]+)_(-?[\d.]+)_shade", os.path.basename(path)).groups()
    own, shade = toned(Image.open(path.replace("_shade", "")).convert("RGBA"), name), Image.open(path).convert("RGBA"); less = NEED.get(name, PX[name.split("-")[0]]) / PX[name.split("-")[0]]
    if less < 1: own, shade = (im.convert("RGBa").resize([round(v * less) for v in im.size], Image.LANCZOS).convert("RGBA") for im in (own, shade))
    mid = own.width / 2; own, box = cropped(own); half, under = cropped(shade.resize([v // 2 for v in shade.size], Image.BOX), 5)
    pose = dict(angle=round(math.radians(float(turn)), 3), middle=[round(mid - box[0], 1), round(mid - box[1], 1)], under=[round(mid / 2 - under[0], 1), round(mid / 2 - under[1], 1)])
    all_.setdefault(name, []).append(pose); cuts += [(own, pose, "at"), (half, pose, "shade")]
def row(name): return f'\t"{name}": {{ dots: {NEED.get(name, PX[name.split("-")[0]])}, poses: {json.dumps(sorted(all_[name], key=lambda p: p["angle"]))} }},'
packed(cuts, 1240, "lying")
open(f"{js}/lying.js", "w").write("""// Made by models/streaks/lying.py: how things look when they lie on the floor. All of that is in one picture, assets/images/streaks/lying.webp.
// dots: px of it that the longer side of a thing has, seen from its front. angle: how it is turned, at: where it is in the picture (x, y, width and
// height), and middle: where in there the middle of the floor under it is. shade and under: the same for its shadow, which is half as large.
export const lying = {
""" + "\n".join(map(row, sorted(all_))) + "\n};\n")
