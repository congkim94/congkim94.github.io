# The things that fall out of the tear (Rift, on the home page)

Each file is a model in Blender's Python. `kit.py` has the materials, the light and the camera they share.
They are drawn after the real products, and no product photo is in them. The sticker on the MacBook (`sticker.png`) is cut out of a picture from Cong.

1. `uv venv -p python3.11 blender && uv pip install -p blender/bin/python bpy==4.5.14 pillow numpy scipy`
2. In this folder: `OUT=<folder> PX=330 SPP=64 <python> macbook.py`. `PX` is the longer side: ball 100, passport 160,
   pixel 180, cap 270, manta 260, boot 280, roller 280, macbook 420, tabi 320, sony 340, aer 350, suitcase 420, racket and racket_black 620, bike 860.
   Clothes are made in another way, see below.
3. `<python> shapes.py <folder> ../../assets/images/streaks ../../assets/javascripts/home-streaks/shapes.js` makes the
   pictures for the page and the circles they bump into each other with. It needs all of them, or else the names of those that are new.

On the page they have the sizes of the real things next to each other, and next to the cat: 3.2 px to a centimeter (`THINGS` in `made.js` has how long
each of them is, and `floor.js` the scale). Where there is less room all of them get smaller, so that the bike still fits. It leans at the wall.

### How they look when they lie on the floor

What is flat falls over and lies there. The floor is seen from above, so those have pictures of their own, with the shadow that they throw:

1. `LIE=<angles> OUT=<folder> PX=<px> SPP=56 <python> macbook.py` lays a model down the way it would come to rest, turned clockwise by so many
   degrees from upright. `FLIP=1` is for the other shoe of a pair, and `LIGHT` makes it brighter or darker:

   | | `PX` | `LIGHT` | `LIE` |
   | --- | --- | --- | --- |
   | racket, racket_black | 376 | .95 | 62,118,-70,-125 |
   | tabi | 200 | 1.1 | 110,-75,150 |
   | tabi, `FLIP=1` | 200 | 1.1 | 75,-110,-150 |
   | sony | 216 | | 0,62,-58,170 |
   | macbook | 256 | .72 | -28,9,34 |
   | passport | 108 | | 10,-24,40 |
   | pixel | 120 | .8 | 35,-50,80 |

2. `<python> lying.py <folder> ../../assets/images/streaks ../../assets/javascripts/home-streaks` puts all of them into one picture,
   and writes down where they are in it.
3. `<python> onto.py ../../assets/images/streaks ../../assets/javascripts/home-streaks` finds out where each place of their front is in there,
   so that the page can turn the one picture into the other while they fall over, without a second outline.

### Clothes

The jacket (`bomber`), the pants, the blazer and the shirt are cloth, and do what cloth does: they hang, turn over in the air, come down and crumple. That is
worked out here. The page gets a net of points for each, a picture of its cloth, and where every point is, and how much light it gets, in some moments of
each fall. It draws the net live (`clothes.js`, `stage.js`), so there is one piece of cloth all the way, and its light and its color stay the same.

`clothes.py` has the shape of each, how stiff it is, and the ways it falls. `bash clothes_all.sh <python> <folder> bomber pants blazer shirt` does all of the
rest, and puts `cloth-….bin` and `cloth-….webp` into the folder, for `assets/images/streaks`. It takes about twenty minutes for each, and needs `scikit-image`
and `pymeshlab` as well (and `apt install libopengl0` on a server). `QUICK=1` is for a try. These are its steps:

| | |
| --- | --- |
| `clothes_hang.py` | makes a net of the shape, and lets it hang |
| `clothes_look.py`, `clothes_skin.py` | the cloth, the seams and what is sewn on, and all of that laid flat in one picture |
| `clothes_light.py` | how much light reaches each point |
| `clothes_fall.py` | how it falls and comes to lie |
| `clothes_keys.py` | the moments of that which the page needs to show the rest |
| `clothes_fewer.py`, `clothes_pack.py` | as few points as are enough at that size, packed |

`clothes_net.py`, `clothes_limbs.py` (where the sleeves and the legs are) and `rounds.py` (the circles for when it bumps into something) are what they share. When a file changes, raise `NEW` in `fabric.js`.

### Solid ones

On a computer, and on a phone that can do it, the things aren't pictures. They are drawn live, stand in a room, and lean on each other (`solid/` in `home-streaks`). `solid.py` makes a light
model out of each of the detailed ones: a net of a few thousand triangles, four pictures of its surface in one (its color, which way each place of it faces,
how rough it is and how much of a metal, and its varnish, holes and fuzz), and up to twelve simple shapes without dents that it bumps into others with.

1. `uv pip install -p <python> coacd xatlas`
2. `OUT=<folder> <python> solid.py macbook`, and so on for each. It takes between 5 and 100 seconds
3. Put `solid-….bin` and `solid-….webp` into `assets/images/streaks`
4. `<python> small.py assets/images/streaks` makes the pictures in half the size, for phones
5. Raise `NEW` in `solid/models.js`

Where the four pictures meet in the file, they run into each other a little, as it is compressed: 7 dots deep, and 3 in the small ones. The page puts that right when it cuts them
apart (`runs` in `solid/paint.js`), or a line of other colors could be seen on some things. That is good for what is plain up to there, and not for fine details, like the strings of a racket.

The clothes are live cloth there, from when they are out of the tear on (`solid/weave.js`). So nothing is worked out of how they fall. `clothes_solid.py` makes these from the
same shape and the same cloth as above, and `clothes_all.sh` runs it at the end:

- an even net of few points, and where these are while it hangs, and while it lies ironed on the floor in three ways (`clothes_flat.py`). The page lets it come down into one of them,
- what is sewn on, such as a lapel, a pocket or a button, as light models that ride on the cloth,
- two pictures of the cloth in one: its color without any light on it, and which way each place of it faces.

The page draws a finer net over the even one, which is round, and as thick as the cloth is (`solid/dress.js`). `clothes_fine.py` does the same, so that everything that is sewn on gets
to its place. How large the patches are that keep their shape, and how firmly, is in `solid/garments.js`.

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
