"""The cat's coat: python cat_coat.py <a photo of her face> <folder with shape.npz and fur.npy>. Writes cat-coat.webp there.
What grows where, and in which color, was measured from photos of Cong's cat, which are not in here. Her face has her own fur from
the photo. Each hair of the rest, and the lower lids, the nose, the mouth, the dots of the whiskers and the ears are as the maker of the
model drew them (README.md), in her colors."""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt, binary_fill_holes, binary_dilation, binary_opening, label
from scipy.interpolate import RBFInterpolator
PHOTO, OUT = sys.argv[-2:]; N, SIZE = 2048, 1024
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)
hx = lambda h: lin(np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])); sm = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); bright = lambda c: c @ np.array([.2126, .7152, .0722], np.float32); rgb = lambda *c: np.array(c, np.float32)
def ramp(v, colors): v = np.clip(v, 0, 1) * (len(colors) - 1); i = np.minimum(v.astype(int), len(colors) - 2); u = (v - i)[..., None]; C = np.array([hx(c) for c in colors]); return C[i] * (1 - u) + C[i + 1] * u
def over(col, new, much): much = np.asarray(much)[..., None]; return col * (1 - much) + new * much

# --- Every dot of the picture: where on her it is, and what the maker of the model drew there.
d = np.load(f'{OUT}/shape.npz'); of, bary = d['of'], d['bary']; on = of >= 0; I = d['ids'][d['tri']][of]; i, j = distance_transform_edt(~on, return_distances=False, return_indices=True); at = lambda v: (bary[..., None] * v[I]).sum(2)[i, j].astype(np.float32)
pos, nrm, inhead = at(d['V']), at(d['N']), at(d['H']); nrm /= np.maximum(np.linalg.norm(nrm, axis=2, keepdims=True), 1e-9); x, y, z = np.moveaxis(pos, 2, 0); az = np.abs(z); fur = np.load(f'{OUT}/fur.npy').astype(np.float32); light = np.maximum(bright(fur), .004); s = srgb(fur); pale = s.min(2) / np.maximum(s.max(2), .02)
def soft(v, much): w = on.astype(np.float32); return gaussian_filter(v * w, much) / np.maximum(gaussian_filter(w, much), 1e-4)
wide = soft(np.log2(light), 9); hair = np.log2(light) - wide; stripes = wide - soft(np.log2(light), 42); hair = np.clip(hair * np.clip(.3 / np.sqrt(np.maximum(soft(hair ** 2, 26), 1e-4)), .8, 2.6), -1.2, 1.2) # where the model is white its hairs can hardly be seen, so they are drawn clearer there
bump = lambda c, r: np.exp(-(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2))
head = sm(x, 2.95, 3.3) * sm(y, 3.05, 3.25); tail = sm(-x, 2.05, 2.4); legs = sm(-y, -1.75, -1.2); belly = sm(-nrm[..., 1], .25, .8) * sm(y, 1.3, 1.6) * (1 - head); behind = sm(-x, -1.7, -.2); out = np.abs(inhead[..., 2]); ear = sm(inhead[..., 1] - (.2 - .82 * (out - .06)), -.02, .02) * sm(out, .05, .08) * sm(x, 2.8, 3.0); throat = np.clip(bump((2.72, 2.95, 0), (.42, .36, .75)) * (1 - head) + .6 * bump((2.95, 3.12, 0), (.3, .22, .6)), 0, 1)

# --- Charcoal, darker along her back, and brown in it: brindled, in streaks that run down her sides, and a hair here and there in front.
def cloud(fine, seed):
    g = np.random.default_rng(seed).normal(size=(40, 40, 40, 3)).astype(np.float32); g /= np.linalg.norm(g, axis=3, keepdims=True); q = pos * fine + 20; i = np.floor(q).astype(int); u = q - i; w = u * u * u * (u * (u * 6 - 15) + 10); o = 0
    for k in np.ndindex(2, 2, 2): k = np.array(k); h = g[tuple(np.moveaxis((i + k) % 40, 2, 0))]; o = o + np.abs(1 - k - w).prod(-1) * ((u - k) * h).sum(-1)
    return o * 1.6
big, mid, small, fine = cloud(.85, 11), cloud(2.1, 12), cloud(4.6, 13), cloud(9.5, 14); pos = np.stack([x + .3 * y, y, z], 2); streaks, thin = cloud(np.array([3.3, 1.15, 1.6]), 21), cloud(np.array([7.2, 2.5, 3.4]), 22)
body = (1 - head) * (1 - legs) * (1 - tail); spine = body * sm(nrm[..., 1], .35, .95)
shade = .285 + .03 * mid + .03 * small + .03 * fine + .02 * np.clip(stripes, -1, 1) - .1 * throat - .03 * tail - .05 * tail * sm(-x, 3.2, 4.6) - .05 * sm(-y, -.45, -.05) - .07 * sm(-y, -.3, -.12) * sm(x, 2.2, 2.4) + .05 * legs + .06 * belly - .065 * spine + .1 * bump((2.62, 1.98, 0), (.35, .26, .26))
peach = .31 + .13 * behind * (1 - .6 * legs) + .05 * bump((.6, 3.1, 0), (2.6, .9, 2)) - .14 * legs - .14 * tail - .28 * throat - .08 * spine + .2 * big + (.5 * streaks + .3 * thin) * (1 - .45 * legs) * (1 - .4 * tail) + .12 * small + .14 * fine + .34 * hair - .26 * head * (1 - ear)
col = over(ramp(shade, ['#171617', '#353335', '#59575a', '#84828a', '#b6b4b8']), ramp(shade + .07, ['#1f1a17', '#4b3e34', '#80695a', '#ab9280', '#cfbba8']), sm(peach, .12, .95) * .78)
# What is hers alone: a pale bar over her chest up to her left shoulder, one peach paw, and a few spots on her legs.
line = y - (2.4 - .5 * z) + .07 * mid + .05 * hair; bar = np.exp(-(line / .105) ** 2) * sm(-z, -.24, .1) * sm(z, -.95, -.55) * sm(x, 1.75, 2.2) * sm(nrm[..., 0], -.35, .2); bar = np.maximum(bar, .42 * np.exp(-((y - 2.55) / .1) ** 2 - ((z - .5) / .16) ** 2) * sm(x, 2.0, 2.4))
paw = .86 * np.exp(-((y - .2) / .2) ** 2) * sm(z, .3, .42) * sm(x, 1.75, 2.0) * sm(nrm[..., 2], .1, .75) * (1 - sm(x, 2.4, 2.52)); spots = .4 * bump((2.3, 1.0, -.55), (.3, .16, .25)) + .35 * bump((-1.9, .95, .5), (.3, .14, .3)) + .34 * bump((-1.2, 2.2, -.85), (.3, .2, .3)) + .38 * bump((1.2, 2.1, .8), (.35, .15, .3))
col = over(col, ramp(np.clip(shade * .8 + .28, 0, 1), ['#56443a', '#86705f', '#ae947d', '#cdb298', '#e2ccb4']), sm(np.clip(bar + paw + spots, 0, 1.2) + .22 * hair + .05 * small, .12, .98) * .95) * (2 ** (hair * 1.05))[..., None]

# --- Her face, from the photo: the same places on both, (z, y) on her and the dots of the photo, and the photo is pulled over them.
# Its eyes, its nose, its mouth, its whiskers and what is behind her are left out, and so are its large lights and shades.
i = Image.open(PHOTO).convert('RGB'); k = i.width / 1666; photo = lin(np.asarray(i.crop([int(v * k) for v in (60, 560, 1160, 1700)]).resize((1100, 1140), Image.LANCZOS)).astype(np.float32) / 255)
SAME = [((.2855, 3.889), (318, 662)), ((-.2855, 3.889), (695, 675)), ((.172, 3.817), (395, 715)), ((-.172, 3.817), (615, 725)), ((.39, 3.916), (250, 640)), ((-.39, 3.916), (765, 640)), ((0, 3.62), (500, 930)), ((.088, 3.63), (425, 908)), ((-.088, 3.63), (580, 908)), ((0, 3.466), (487, 1008)), ((0, 3.325), (482, 1060)), ((0, 3.243), (480, 1105)), ((.245, 3.505), (365, 955)), ((-.245, 3.505), (625, 955)), ((0, 3.965), (508, 640)), ((0, 4.36), (535, 300)), ((.23, 4.36), (385, 335)), ((-.23, 4.36), (690, 335)), ((.705, 4.014), (95, 560)), ((-.705, 4.014), (985, 560)), ((.70, 3.72), (100, 740)), ((-.722, 3.72), (985, 760)), ((.55, 3.40), (215, 935)), ((-.55, 3.40), (790, 935))]
v, u = np.mgrid[0:1140, 0:1100].astype(np.float32); round_ = lambda a, b, w, h, t=0: (((u - a) * np.cos(t) + (v - b) * np.sin(t)) / w) ** 2 + (((v - b) * np.cos(t) - (u - a) * np.sin(t)) / h) ** 2 < 1
hide = round_(322, 668, 100, 82, .35) | round_(690, 680, 100, 82, -.35) | round_(500, 945, 92, 62) | ((np.abs(v - 1015 - .0009 * (u - 487) ** 2) < 22) & (np.abs(u - 487) < 190)) | ((np.abs(v - 810 - (u - 80) * .42) < 13) & (u < 285)) | ((np.abs(v - 925 - (u - 750) * .24) < 10) & (u > 740))
hide |= (u < 75) | (v > 1085) | ((u < 150) & (v > 770)) | ((v > 930) & (u > 690)) | ((v > 1130 - .62 * (u - 690)) & (u > 690) & (v > 850)) | ((u > 1000) & (v > 640)) | ((v < 330) & (np.abs(u - 538) > 175)) | (v < 262)
w = (~hide).astype(np.float32); around = lambda c, much: gaussian_filter(c * w, much) / np.maximum(gaussian_filter(w, much), 1e-3); photo = np.where(hide[..., None], np.stack([around(photo[..., c], 26) for c in range(3)], 2), photo) / np.maximum(around(bright(photo), 75), 1e-3)[..., None]
some = on & (head > .02) & (x > 3.05) & (ear < .98) & (nrm[..., 0] > -.25); warp = RBFInterpolator(np.array([a for a, _ in SAME]), np.array([b for _, b in SAME], float), kernel='thin_plate_spline', smoothing=.0004); q = np.concatenate([warp(p) for p in np.array_split(np.c_[z[some], y[some]], 40)]); pick = lambda P: map_coordinates(P, [q[:, 1], q[:, 0]], order=1, mode='nearest')
face, good = np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32); face[some] = np.stack([pick(photo[..., c]) for c in range(3)], 1); good[some] = pick(gaussian_filter(w, 18)) * (q[:, 0] > 40) * (q[:, 0] < 1060) * (q[:, 1] > 262) * (q[:, 1] < 1100)
muzzle = np.exp(-((az / .42) ** 4 + ((y - 3.42) / .24) ** 4)); good = soft(good * sm(y, 3.36, 3.56) * (1 - muzzle * .9) * (1 - ear) * sm(nrm[..., 0], -.1, .3) * (1 - sm(y, 4.3, 4.42)), 8); g = bright(face)[..., None]; hers = np.clip(g ** .92 * (1 + (face / np.maximum(g, 1e-4) - 1) * .8), .12, 3.2) * rgb(.1166, .1142, .1171); skin = over(col, hers, good)

# --- What the model has drawn on it: its lids, the light around its eyes, its muzzle and its mouth stay, and its stripes fade.
t = np.log2(light / .33); t = np.where(t < -1.2, -.36 + (t + 1.2) * 1.05, np.where(t < .55, .3 * t, .165 + (t - .55) * .62)); on_face = head * sm(x, 3.02, 3.35) * (1 - ear); skin = skin * (1 + on_face * (2 ** t - 1))[..., None]
more = on_face * (1 - good); g = np.random.default_rng(3).normal(size=(N, N)).astype(np.float32); g = gaussian_filter(g, (1.1, 1.6)) - gaussian_filter(g, 4); g /= g.std(); skin *= (2 ** (np.clip(np.log2(light) - soft(np.log2(light), 6), -.8, .8) * .9 * more) * (1 + np.clip(g, -2, 2) * .085 * more) * (1 + .3 * muzzle * sm(x, 3.6, 3.9) * (1 - ear)))[..., None]
skin *= 1 + (muzzle * sm(x, 3.7, 3.95))[..., None] * rgb(.07, .015, -.05); skin *= rgb(.955, 1, 1.075) # her lips are a little warmer. And she is a little cooler, as in the light of her photos
# Her nose is dark at its rim, and pink in the middle.
nose = np.clip(soft(sm(x, 3.98, 4.04) * np.exp(-((az / .125) ** 6 + ((y - 3.6) / .095) ** 6)) * sm(1 - fur[..., 2] / np.maximum(fur[..., 0], .01), .42, .66) * sm(-light, -.42, -.3), 1.6), 0, 1); pink = np.exp(-((z / .05) ** 2 + ((y - 3.595) / .045) ** 2))[..., None]; skin = over(skin, np.clip(light / .17, .12, 1.6)[..., None] * (hx('#54403f') * (1 - pink) + hx('#a0706a') * pink), nose)
# Her ears: bare skin and long hairs in front, short dark fur behind.
bare = ear * sm(light, .12, .3) * sm(pale, .38, .58) * sm(nrm[..., 0], -.15, .2); skin = over(skin * (1 - (ear * (1 - bare))[..., None] * rgb(.38, .4, .38)), light[..., None] * .34 * (1 + (fur / light[..., None] - 1) * .34) * rgb(1.03, .96, 1), bare)
# Her eyes. The page draws them (cat-draw.js), so those of the model go. Fur comes down to the edge of her upper lids, and lies on them, too, for when they are shut. Above their
# corners at the nose the model is dark, like an angry brow, so it is lighter there.
def both(a, b, r): h = np.clip(.5 + .5 * (b - a) / r, 0, 1); return b + (a - b) * h - r * h * (1 - h)
opening = lambda a, b: both(1.35 - np.hypot(a - .06, b + .52), -both(np.hypot(a, b) - .98, -both(b + 1, -.25 - a, .1), .18), .12) # as in cat-draw.js, and so are the numbers of the next lines
v, u = np.mgrid[0:N, 0:N].astype(np.float32); dot = N * .0196; up = np.array([-.0436 * .9901, 1 - .0436 ** 2, -.0436 * .1339]); up /= np.linalg.norm(up) # dot: so many dots of the picture are as wide as 1 in there
for k in (1, -1):
    a, b, c = .71 * x - 2.6457, .71 * y + .108 - 2.8612, .71 * k * z - .2013; p, q = (-.134 * a + .991 * c) / .0746, (a * up[0] + b * up[1] + c * up[2]) / .0746
    near = (np.hypot(p, q) < 2.4) & (x > 3.2) & (np.sign(z) == k); e = -opening(p, q); g = np.stack([-opening(p + .02, q) - e, -opening(p, q + .02) - e], 2); g /= np.maximum(np.linalg.norm(g, axis=2, keepdims=True), 1e-6); shut = near & (e < 0)
    far = .3 * np.clip(1 - e / .7, 0, 1) * sm(q, 0, .5) * near * ~shut; over_ = np.where(shut, 1.96 - 2 * q, 0) * sm(q, -.85, -.7); some = (far > 0) | (over_ > 0) # from a little further out, and on the lid from above it, upside down
    skin[some] = np.stack([map_coordinates(skin[..., i], [(v - (g[..., 1] * far + over_) * dot)[some], (u - k * g[..., 0] * far * dot)[some]], order=1, mode='nearest') for i in range(3)], 1)
    skin *= (1 + .9 * np.exp(-((p + .95) / .5) ** 2 - ((q - 1.15) / .42) ** 2) * near)[..., None]
img = Image.fromarray((np.clip(srgb(np.clip(skin, 0, 1)), 0, 1) * 255).round().astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS); img.save(f'{OUT}/cat-coat.webp', quality=82, method=6); img.save(f'{OUT}/coat.png'); print('covered', on.mean().round(2), 'mean', np.asarray(img).mean((0, 1)).round(), os.path.getsize(f'{OUT}/cat-coat.webp'), 'bytes')
