# The view out of the window

The source of the pictures in `assets/images/home-view/`, which the home page shows with
`?look=view` (`assets/javascripts/home-view/`). It is a real 3D scene, rendered with Blender's
Cycles. Nothing here is needed to build the site.

| File | What it makes |
| --- | --- |
| `grow.py` | The trees: wood, leaves, winter twigs and the snow that lies on the branches |
| `scene.py` | The place: meadow, woods, hills, the camera at an upstairs window, and the light |
| `clouds.py` | The clouds, as a volume |
| `pack.py` | The images the page loads |
| `render.sh` | All of it, in order. About 35 minutes on 4 cores |

The light is rendered in parts, each of them white: the sky (`sky`), and the sun in the morning,
at midday and in the evening (`am`, `noon`, `pm`). The page colors and adds them
(`moods.js`), so one scene serves every hour. `air` is how much haze lies in front of everything,
and `tree` marks the tree.

To run it, with Python 3.13:

```bash
python3.13 -m venv scripts/home-view/.venv && scripts/home-view/.venv/bin/pip install bpy==5.2.6 numpy scipy numba pillow
```

```bash
PATH="$PWD/scripts/home-view/.venv/bin:$PATH" bash scripts/home-view/render.sh
```

The renders land in `scripts/home-view/work/`, which Git ignores.
