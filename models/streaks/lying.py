"""All the pictures of things that lie on the floor in one, with their shadows, and where each of them is in it.
python lying.py <folder with name_angle.png and name_angle_shade.png> <folder for the picture> <the script to write>. PX: as they were drawn
The bomber also has some of what happens until it lies there: name_angle@milliseconds.png. Those go by fast, and are drawn with only LESS of its PX."""
import sys, glob, os, re, json, math
from PIL import Image, ImageEnhance
src, out, js = sys.argv[1:4]
PX = dict(racket=376, tabi=200, sony=216, macbook=256, passport=108, pixel=120, bomber=600); WIDE, GAP, LESS = 1240, 2, .5
NEED = dict(sony=132, macbook=212, passport=88, pixel=104) # how large the page shows them at most. What was drawn larger is made as small as that
TONE = dict(bomber=.87, tabi=1.25, sony=1.12, racket=1.14, macbook=.95) # so that they are as bright as their front, which they take the place of
def toned(im, name): a = im.getchannel("A"); im = ImageEnhance.Brightness(im.convert("RGB")).enhance(TONE.get(name.split("-")[0], 1)); im.putalpha(a); return im
cuts, all_ = [], {}
for path in sorted(glob.glob(f"{src}/*_shade.png")):
    name, turn, after = re.match(r"([a-z-]+)_(-?[\d.]+)(?:@(\d+))?_shade", os.path.basename(path)).groups()
    if after: continue
    own, shade = toned(Image.open(path.replace("_shade", "")).convert("RGBA"), name), Image.open(path).convert("RGBA"); less = NEED.get(name, PX[name.split("-")[0]]) / PX[name.split("-")[0]]
    if less < 1: own, shade = (im.convert("RGBa").resize([round(v * less) for v in im.size], Image.LANCZOS).convert("RGBA") for im in (own, shade))
    mid = own.width / 2
    box = own.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox(); own = own.crop(box)
    half = shade.resize([v // 2 for v in shade.size], Image.BOX); under = half.getchannel("A").point(lambda a: 255 if a > 5 else 0).getbbox(); half = half.crop(under)
    pose = dict(angle=round(math.radians(float(turn)), 3), middle=[round(mid - box[0], 1), round(mid - box[1], 1)], under=[round(mid / 2 - under[0], 1), round(mid / 2 - under[1], 1)])
    all_.setdefault(name, []).append(pose); cuts += [(own, pose, "at"), (half, pose, "shade")]
    for one in sorted((p for p in glob.glob(f"{src}/{name}_{turn}@*.png") if "shade" not in p), key=lambda p: int(re.search(r"@(\d+)", p)[1])):
        im = toned(Image.open(one).convert("RGBA"), name); box = im.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox()
        pose.setdefault("comes", []).append(dict(after=int(re.search(r"@(\d+)", one)[1]) / 1000)); cuts.append((im.crop(box), pose["comes"][-1], "at"))
# in rows, the high ones first
x = y = high = 0; cuts.sort(key=lambda c: -c[0].height); sheet = Image.new("RGBA", (WIDE, 9000))
for im, pose, what in cuts:
    if x + im.width > WIDE: x, y, high = 0, y + high + GAP, 0
    sheet.paste(im, (x, y)); pose[what] = [x, y, *im.size]; x += im.width + GAP; high = max(high, im.height)
sheet = sheet.crop((0, 0, WIDE, y + high)); sheet.save(f"{out}/lying.webp", quality=80, alpha_quality=80, method=6)
rows = [f'\t"{name}": {{ dots: {NEED.get(name, PX[name.split("-")[0]])}, poses: {json.dumps(sorted(poses, key=lambda p: p["angle"]))} }},' for name, poses in sorted(all_.items())]
open(js, "w").write("""// Made by models/streaks/lying.py: how things look when they lie on the floor. All of that is in one picture, assets/images/streaks/lying.webp.
// dots: px of it that the longer side of a thing has, seen from its front. angle: how it is turned, at: where it is in the picture (x, y, width and
// height), and middle: where in there the middle of the floor under it is. shade and under: the same for its shadow, which is half as large.
// comes: what it looks like before that, so many seconds after its lower edge touched the floor, in LESS of the size.
export const LESS = """ + str(LESS) + """;
export const lying = {
""" + "\n".join(rows) + "\n};\n")
print(sheet.size, sum(len(p) for p in all_.values()), "ways to lie,", os.path.getsize(f"{out}/lying.webp") // 1024, "KB")
