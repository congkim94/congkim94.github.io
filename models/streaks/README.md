# The things that fall out of the tear (`/streaks.html`)

Each file is a model in Blender's Python. `kit.py` has the materials, the light and the camera they share.
They are drawn after the real products, and no product photo is in them. The sticker on the MacBook (`sticker.png`) is cut out of a picture from Cong.

1. `uv venv -p python3.11 blender && uv pip install -p blender/bin/python bpy==4.5.14 pillow numpy scipy`
2. In this folder: `OUT=<folder> PX=330 SPP=64 <python> macbook.py`. `PX` is the longer side: ball 100, passport 160,
   pixel 180, cap 270, manta 260, boot 280, roller 280, macbook 420, tabi 320, sony 340, shirt 480, aer 350, suitcase 420, racket 620, bike 860.
   The jacket, the pants and the blazer are made in another way, see below.
3. `<python> shapes.py <folder> ../../assets/images/streaks ../../assets/javascripts/home-streaks/shapes.js` makes the
   pictures for the page and the circles they bump into each other with. It needs all of them, or else the names of those that are new.

On the page they have the sizes of the real things next to each other, and next to the cat: 3.2 px to a centimeter (`THINGS` in `things.js` has how long
each of them is, and `floor.js` the scale). Where there is less room all of them get smaller, so that the bike still fits. It leans at the wall.

### How they look when they lie on the floor

What is flat falls over and lies there. The floor is seen from above, so those have pictures of their own, with the shadow that they throw:

1. `LIE=<angles> OUT=<folder> PX=<px> SPP=56 <python> macbook.py` lays a model down the way it would come to rest, turned clockwise by so many
   degrees from upright. `FLIP=1` is for the other shoe of a pair, and `LIGHT` makes it brighter or darker:

   | | `PX` | `LIGHT` | `LIE` |
   | --- | --- | --- | --- |
   | racket | 376 | .95 | 62,118,-70,-125 |
   | tabi | 200 | 1.1 | 110,-75,150 |
   | tabi, `FLIP=1` | 200 | 1.1 | 75,-110,-150 |
   | sony | 216 | | 0,62,-58,170 |
   | macbook | 256 | .72 | -28,9,34 |
   | passport | 108 | | 10,-24,40 |
   | pixel | 120 | .8 | 35,-50,80 |

2. `<python> lying.py <folder> ../../assets/images/streaks ../../assets/javascripts/home-streaks` puts all of them into one picture,
   and writes down where they are in it.

### Clothes

The jacket (`bomber`), the pants, the blazer and the shirt are cloth, and do what cloth does: they hang, fall, crumple and topple over. That is worked out
here, and the page shows it:

- `clothes.py` has the shape of each, how stiff it is, and which moments there are pictures of.
- `clothes_drop.py` makes a net of that, lets it hang, and lets it fall to the floor.
- `clothes_lies.py` draws it then: the cloth, the seams and what is sewn on. The front of the shirt is from `shirt.py`.
- `clothes_moves.py` finds out where each bit of it goes from one picture to the next. The page bends each picture into the next one with that, so that a few
  of them are enough for it to move smoothly.

`bash clothes_all.sh <python> <what> <folder> <name:yaw,lean,roll> …` does all of that, and puts the pictures into `<folder>/all`. It takes about ten minutes, and
needs `scikit-image` and `pymeshlab` as well. For the shirt, first run `FLAT=1 PX=1200 SPP=48 OUT=<folder> <python> shirt.py`. These are the ways they fall:

| | |
| --- | --- |
| bomber | ja:0,-10,-8 jb:0,-12,20 jc:0,-14,-28 |
| pants | pa:0,-10,-6 pb:0,-14,24 pc:12,-8,-30 |
| blazer | ba:0,-10,8 bb:8,-14,-22 bc:-6,-16,15 |
| shirt | sa:0,-12,-7 sb:0,-16,20 sc:0,-10,-34 |

Then put all of them into one folder for `lying.py`. When only clothes are in there, it makes only theirs: a picture for each (`lying-….webp`), and `clothes.js`.
The page fetches those once the first thing has come out of a tear.

## The cat

She is drawn live by the page (`cat-draw.js`), so there are no pictures of her here. Two files are made for that:

- **Her body**, `cat.bin`. It is made from ["Orange Tabby Cat: Textured Pet"](https://sketchfab.com/3d-models/orange-tabby-cat-textured-pet-a71b283d016049bcaa372bbb7886436a)
  by itzKiiro, licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) (made with AI in Instanced Studio).
  It was changed: the pose, the bones, the eyes and the colors of the coat are new. Download it as a `.glb`
  ([here](https://www.instanced.app/models/cat) without an account), then:
  1. `uv pip install -p <python> scikit-image pymeshlab xatlas` (and `apt install libopengl0` on a server)
  2. `<python> cat_shape.py <model.glb> <folder>` takes off its whiskers and loose spikes of fur, and puts it the way she stands. 75 seconds
  3. `<python> cat_body.py <folder>` makes it as round as she is (`THICK`), and gives it her bones (`cat_bones.py`) and its fur
- **Her coat**, `cat-coat.webp`, has the colors of Cong's own cat, from photos that are not in here:
  `<python> cat_coat.py <the close photo of her face> <folder>`

Put both in `assets/images/streaks/`, and change their `?v=` in `cat.js`.

How she moves was worked out from how cats move, and no animation was copied: see [cat-movement.md](cat-movement.md). It is in `cat-body.js`,
and what she does in `cat-mind.js`.
