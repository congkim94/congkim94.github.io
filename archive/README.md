Files in here are not used by the live site. They were moved out of the project so the working folders only contain what the pages, styles, and scripts still reference.

Jekyll does not publish this folder. Nothing here is linked from a page, include, stylesheet, or script.

- `oval-home.html` — previous homepage (oval + bento). Replaced by the split homepage at `/`.
- `assets/images/home-v2/grass-ascii.jpg`, `assets/videos/home-v2/grass-ascii*` — rice field photo and renders for the living ASCII strip in the split homepage panel. Replaced by the tennis court, listed below. The color grades tuned for grass are in git at `35a71c3`, in `assets/javascripts/living-ascii/grade.js`.
- `assets/javascripts/home-split-ascii.js`, `assets/javascripts/home-split-shader.js` — the ASCII sky (top) and tennis court (bottom) of the split homepage panel. Replaced by the rippled glass (`assets/javascripts/home-split-glass.js`). They come with `assets/javascripts/living-ascii/`, `assets/javascripts/vendor/three.module.js`, and `assets/images/home-v2/court-ascii.jpg`. Their markup is in `home-split-ascii.html` and their styles in `assets/stylesheets/_home-split-ascii.scss`.
- `assets/javascripts/home-split-leaves.js`, `assets/javascripts/home-leaves/` — Leaves: window light with a tree's shadow moving in the wind, the other version of the panel. It is complete and works with the panel's current markup and styles. To use it, move both to `assets/javascripts/` and point the script tag in `_includes/home-v2/split.html` at `home-split-leaves.js`.
