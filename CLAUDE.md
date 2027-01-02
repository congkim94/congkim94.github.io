# CLAUDE.md

Cong Kim's portfolio, a static Jekyll 4 site published at https://congkim.com (GitHub Pages via Actions).
Audience, purpose, and content rules for case studies live in PRODUCT.md:

@PRODUCT.md

## Commands

- Run locally: `bundle exec jekyll serve --host 0.0.0.0 --livereload --force_polling` → http://127.0.0.1:4000/ (also `/launch`)
- Build only: `bundle exec jekyll build` (output goes to `_site/`, which is ignored — never edit it)
- Locked case studies on a local build open with the password `local`, or with `CASE_PASSWORD=<password>` before the command.
- Re-encrypt the old password pages: `STATICRYPT_PASSWORD=<password> npm run encrypt-cases` (needs StatiCrypt via `npm install`). Never write the password into a file in this repo.
- Ruby version is pinned in `.ruby-version` (4.0.7) and must match `.github/workflows/jekyll-pages.yml` and `.github/workflows/preview.yml`.
- Deploy = push to `master`. The workflow builds and deploys; there is no manual deploy step.

## Cloud sessions

Cong works on this project in Claude Code cloud sessions.

- `.claude/hooks/cloud-setup.sh` installs Ruby and the gems when a cloud session starts. When you change `.ruby-version`, update the checksum in it too.
- Work on the session's branch and open a pull request. Merging it into `master` puts it live, so merge or push to `master` only when Cong says so.
- Run `bundle exec jekyll build` before you push. Cong may not be able to open a cloud session's local server, so never give a `127.0.0.1` link as the way to check the work.
- Files that Git ignores (such as `dev/`, the local test pages) exist only on Cong's Mac. If a task needs them, say so.
- Each pull request gets a preview link from `.github/workflows/preview.yml` (hosted on Cloudflare Pages). Point Cong to it to review the work before merging.
- Report design changes in text. Send screenshots only when Cong asks for them.

## Project map

- `index.html` — home page (front matter flags such as `split: true`, `day: true`, `gate: true` switch behavior in `_layouts/default.html`).
- Root `*.html` pages (`wallo.html`, `travel.html`, `ae-protected.html`, …) are thin wrappers: front matter + `{% include … %}`. The real markup lives in `_includes/`.
- `_includes/home-v2/` — current home page sections. `_data/bento.yml` — the home grid of case-study cards.
- The panel of the home page is Rift (`home-split-streaks.js` starts it): it is plain, until someone tears it open. `_data/rift.yml` lists what it loads, so that the page can start with that at once (`solid` and `pictures` are what the two versions of its things need). When one of its files gets a new `?v=`, change that there too. Its styles are in `_sass/_components/_rift.scss`, and the colors of the home page in `_pearl.scss`. The four other experiences that it had once are only in git (`archive/README.md`).
- The things that fall out of Rift are solid models: a physics engine lets them lean and lie on each other, and the clothes are live cloth, which they can land and lie on (`home-streaks/solid/`, which starts in `solids.js`; `beds.js` is what the engine knows of the clothes). Phones and tablets have the same, only lighter (`isPhone` there): clothes drawn less finely and worked out half as often, every other shadow in each picture, smaller pictures on the things (`solid-*-small.webp`), and as many dots as there is time for. What can't do that (too slow, without WebGL2 or WebAssembly, or a phone that draws a ball wrong) gets pictures of the things (`home-streaks/things.js`), and so does a phone with little memory, with data saver on, or with less motion (`default.html`). Both do the same for the panel: each thing comes out once and stays wherever it comes to lie, also in front of the words, and when all of them are out a tear still opens, but nothing comes. What they share is in `made.js` (the list of things), `floor.js`, `stage.js` and `gl.js`. The clothes of the pictures are in `cloth-*` files, and the solid ones in `solid-*`, like the other models. The engine is Rapier, in `assets/javascripts/vendor/`, and `node scripts/rapier.mjs` puts it together. How the models are made: `models/streaks/README.md`.
- The cat of Rift (`home-streaks/cat*.js`) plays with the ball of the hint, runs off when something falls, and comes back 5 seconds after the last thing that fell. Then she plays among all that lies there, and rests on the clothes, until the next one falls, or someone lets go of something heavy over her. She never moves the clothes, so they stay neat. What is firm, level and not too high, like the suitcase or the backpack when they lie flat, she jumps up on, also when clothes lie over it. She sits or lies up there for a while and jumps down again, and when it is taken away from under her she falls on her feet, and runs off (only the solid version knows what is firm: `firm` and `bears` in `solids.js`). What is where she asks the things for, and both versions of them answer alike (the part for the cat in `things.js` and `solid/solids.js`). `cat-ways.js` finds her ways and what she could do, `cat-mind.js` is what she does, and `cat-front.js` draws what is in front of her once more, over her.
- Over the surface of Rift a mouse gets a cursor of its own (`home-streaks/cursor*.js`): an arrow that trembles in white light, and cracks under its tip, along which it tears on a press. It fades after the first tear, until the page is loaded again. It is loaded when a mouse moves there first, so phones never load it. Over things and links the pointer of the system is there.
- The case studies that open on the home page wear its colors (Pearl). The password pages go by the time of day (`home-day.js`).
- `_includes/case-window.html` — the window a case study opens in. A study rests in a `<template>` until then, so nothing in it loads with the page.
- `_layouts/default.html` (current) and `_layouts/protected.html` (legacy).
- Styles: `assets/stylesheets/main.scss` imports `_sass/_base/*` and `_sass/_components/*` (one partial per page/component).
- Font: Google Sans Flex from `assets/fonts/`, cut down to weights 400–500 and optical sizes 12–72 so that it is there before the words come in (`_includes/font.html`). A heavier weight or larger size needs a new cut.
- Scripts: plain JS in `assets/javascripts/` (no bundler, no framework). jQuery/TweenMax/anime are legacy vendored libraries.
- The icon of the site is the tear of Rift: `favicon.svg`, which `favicon.png` (192 px) and `favicon.ico` (16, 32 and 48 px) are made from, and with its rays for phones, `apple-touch-icon.png` (180 px), made from `assets/images/icon/tear-with-rays.svg`. Change them together, with a new `?v=` in both layouts.
- CSS/JS are cache-busted by hand with `?v=` query strings in `_layouts/default.html`; bump the number when you change `main.scss` or `home-day.js`.
- Locked case studies on the home page: `assets/locked/*.json` publish `_includes/{ae,checkout,ds}-case.html` encrypted (`_plugins/locked_cases.rb`), and `locked-case.js` opens them in the case window. The password is the repository secret `CASE_PASSWORD`; the deploy stops without it. Never include these files in a page directly: their text would be public.
- Old password pages: `*-protected.html` gate pages, plus StatiCrypt-encrypted output in the `f9133…e43/` directory. Edit the source include (e.g. `_includes/ae.html`), then rerun `npm run encrypt-cases` — do not hand-edit the encrypted HTML.
- `archive/` — retired pages and assets, excluded from the build. Don't revive things from here unless asked.
- `plans/` — self-contained implementation plans (animation audit). Follow a plan exactly; don't invent values.
- `.impeccable/`, `.twombly/` — state for design tools. Leave alone unless using that tool.
- `.cursor/` — the original Cursor setup, kept so Cursor still works. The Claude equivalents are in `.claude/`.

## Core principles

This is the portfolio of a Senior Product Designer. Code and design decisions should meet professional portfolio standards.

1. Prioritize clarity and storytelling over visual complexity.
2. The portfolio should communicate product thinking, not just visuals.
3. Performance, accessibility, and responsive behavior are required.
4. Code must be clean, modular, and maintainable.
5. Every component should have a clear purpose.

## Code quality

- Match the existing stack: Jekyll includes + Liquid, SCSS partials, vanilla JS. Don't add a framework, bundler, or TypeScript build step without asking.
- Clear naming; one SCSS partial per component; avoid duplicated logic and extract reusable pieces into includes or shared partials.

## Accessibility (required)

- Semantic HTML, alt text on every image, accessible color contrast (in every theme), keyboard navigation, visible focus states.
- Use ARIA only when necessary.
- Respect `prefers-reduced-motion` for animation.

## Typography (strict)

Set type with the classes in `_sass/_base/_type.scss`. Do not invent a font size, weight, line height, or letter-spacing.

- Display: `type-display-xs` through `type-display-xl`
- Body: `type-body-sm` (12), `type-body` (14), `type-body-lg` (16), `type-body-xl` (20)
- `type-label` names a thing. `type-cta` is a button label.
- Emphasis: `type-strong`. Italic: `type-italic`.

Put the class on the element. Do not override `font-size`, `font-weight`, `line-height`, or `letter-spacing` in component CSS, including inside container queries. Layout (padding, width, color) can still change.

## Content

Case-study wording stays as written unless Cong asks for copy changes. Never invent metrics, quotes, customers, team members, or screens.

## Git

- Don't commit `.DS_Store`, `_site/`, `.ssl/`, `node_modules/`, or `.claude/settings.local.json`.
- Write a short descriptive commit message for each change (not "final").
