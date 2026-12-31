# The things that fall out of the tear (`/streaks.html`)

Each file is a model in Blender's Python. `kit.py` has the materials, the light and the camera they share.
They are drawn after the real products, and no product photo is in them. The sticker on the MacBook (`sticker.png`) is cut out of a picture from Cong.

1. `uv venv -p python3.11 blender && uv pip install -p blender/bin/python bpy==4.5.14 pillow numpy scipy`
2. In this folder: `OUT=<folder> PX=330 SPP=64 <python> macbook.py`. `PX` is the longer side: ball 100, passport 160,
   pixel 180, cap 270, manta 260, boot 280, roller 280, macbook 420, tabi 320, sony 340, shirt 480, bomber 560, aer 350, suitcase 420, racket 620, bike 620.
3. `<python> shapes.py <folder> ../../assets/images/streaks ../../assets/javascripts/home-streaks/shapes.js` makes the
   pictures for the page and the circles they bump into each other with. It needs all of them.

## The cat

She is drawn live by the page (`cat-draw.js`), so there are no pictures of her here. Two files are made for that:

- **Her body**, `cat.bin`. Its shape is that of ["3d modelling my cat: Fripouille"](https://sketchfab.com/3d-models/3d-modelling-my-cat-fripouille-0ab14bf98e754f8d90fe1bf1c84ca66c)
  by guillaume bolis, licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). It was changed: the pose, the bones, the ears, the face and
  the coat are new. Download it as a `.glb`, then: `<python> cat_body.py <cat.glb> <folder>`
- **Her coat**, `cat-coat.webp`, is that of Cong's own cat, from photos that are not in here: `<python> cat_coat.py <a photo of her face> <folder>`

Put both in `assets/images/streaks/`, and change their `?v=` in `cat.js`.

How she moves was worked out from how cats move, and no animation was copied: see [cat-movement.md](cat-movement.md). It is in `cat-body.js`,
and what she does in `cat-mind.js`.
