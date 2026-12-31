# The things that fall out of the tear (`/streaks.html`)

Each file is a model in Blender's Python. `kit.py` has the materials, the light and the camera they share.
They are drawn after the real products, and no product photo is in them. The sticker on the MacBook (`sticker.png`) is cut out of a picture from Cong.

1. `uv venv -p python3.11 blender && uv pip install -p blender/bin/python bpy==4.5.14 pillow numpy scipy`
2. In this folder: `OUT=<folder> PX=330 SPP=64 <python> macbook.py`. `PX` is the longer side: ball 100, passport 160,
   pixel 180, cap 270, manta 260, boot 280, roller 280, macbook 420, tabi 320, sony 340, shirt 480, bomber 560, aer 350, suitcase 420, racket 620, bike 620.
3. `<python> shapes.py <folder> ../../assets/images/streaks ../../assets/javascripts/home-streaks/shapes.js` makes the
   pictures for the page and the circles they bump into each other with. It needs all of them.
4. The cat (`cat.py`) is drawn after Cong's own, from photos that are not in here. It has bones, so one model gives every picture of what it does (`frames()`):
   `OUT=<folder> PX=440 SPP=36 <python> cat.py 0:66`, or a few at a time in several terminals. `<python> cat_sheet.py <folder> ../../assets/images/streaks/cat.webp`
   puts them on one sheet. `cat.js` says which picture is where.
