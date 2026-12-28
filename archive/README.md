Files in here are not used by the live site. They were moved out of the project so the working folders only contain what the pages, styles, and scripts still reference.

Jekyll does not publish this folder. Nothing here is linked from a page, include, stylesheet, or script.

- `oval-home.html` — previous homepage (oval + bento). Replaced by the split homepage at `/`.
- `assets/images/home-v2/grass-ascii.jpg`, `assets/videos/home-v2/grass-ascii*` — rice field photo and renders for the living ASCII strip in the split homepage panel. Replaced by the tennis court, listed below. The color grades tuned for grass are in git at `35a71c3`, in `assets/javascripts/living-ascii/grade.js`.
- `assets/javascripts/home-split-ascii.js`, `assets/javascripts/home-split-shader.js` — the ASCII sky (top) and tennis court (bottom) of the split homepage panel. Replaced by the rippled glass, listed below. They come with `assets/javascripts/living-ascii/`, `assets/javascripts/vendor/three.module.js`, and `assets/images/home-v2/court-ascii.jpg`. Their markup is in `home-split-ascii.html` and their styles in `assets/stylesheets/_home-split-ascii.scss`.
- `assets/javascripts/home-split-leaves.js`, `assets/javascripts/home-leaves/` — Leaves: window light with the shadow of an old elm moving in the wind, and rain and snow. It works in git at `cba7e10` (pull request 14).
- `assets/javascripts/home-split-glass.js`, `assets/javascripts/home-glass/` — the rippled glass on the split homepage panel, whose light writes xin chào, and the panel's clock and themes that went by the time of day. Replaced by the flame (`assets/javascripts/home-split-flame.js`) and the themes in `_data/themes.yml`. Its markup is in `home-split-glass.html` and its styles in `assets/stylesheets/_home-split-glass.scss`. `scripts/glass-shapes/` made the words.
- Versions of the homepage that were tried before the flame. All of them work in git at `cba7e10` (pull request 14).
  - `assets/javascripts/home-bloom/`, `home-split-bloom.js`, `home-oval-bloom.js`, `home-oval-landing.js`, `_sass/_components/_home-bloom.scss` — a soft form that follows the pointer, beside the sentence or in the panel.
  - `assets/javascripts/home-gradient/`, `home-split-gradient.js`, `home-picker.js`, `_sass/_components/_home-gradient.scss`, `_home-picker.scss` — nine more shapes and eleven colors for the flame, a dawn, and a menu to try them.
  - `assets/javascripts/home-day-weather.js` — `home-day.js` with themes for rain and snow, from the visitor's place and Open-Meteo. The window light uses it.
