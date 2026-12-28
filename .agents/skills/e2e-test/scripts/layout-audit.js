/*
 * Layout audit: measures the current page and lists likely visual problems.
 * It reads the page and changes nothing. Results are leads to check by eye, not verdicts.
 *
 * Load it in the page, then call:  __layoutAudit()
 * Options: __layoutAudit({ root: "#main", limit: 15 })
 */
(() => {
  window.__layoutAudit = (opts = {}) => {
    const root = opts.root ? document.querySelector(opts.root) : document.body;
    if (!root) return { error: `Nothing matches ${opts.root}` };
    const limit = opts.limit || 15;
    const vw = document.documentElement.clientWidth;
    const found = {};
    const add = (kind, item) => (found[kind] ||= []).push(item);

    const name = (el) => {
      const cls = [...el.classList].slice(0, 2).map((c) => "." + c).join("");
      const text = (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 30);
      return el.tagName.toLowerCase() + (el.id ? "#" + el.id : cls) + (text ? ` "${text}"` : "");
    };
    const round = (n) => Math.round(n * 10) / 10;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    // Text hidden on purpose for screen readers is 1px in size.
    const srOnly = (el) => {
      const r = el.getBoundingClientRect();
      return r.width <= 1 || r.height <= 1;
    };
    const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

    const all = [...root.querySelectorAll("*")].filter((el) => !el.closest("svg svg, script, style, noscript") && visible(el) && !srOnly(el));
    const css = new Map(all.map((el) => [el, getComputedStyle(el)]));
    const styleOf = (el) => css.get(el) || getComputedStyle(el);

    // ---- Overflow and clipping ----
    if (document.documentElement.scrollWidth > vw + 1) {
      add("pageScrollsSideways", `content is ${document.documentElement.scrollWidth}px wide in a ${vw}px window`);
      const wide = all.filter((el) => el.getBoundingClientRect().right > vw + 1);
      const leaves = wide.filter((el) => !wide.some((o) => o !== el && el.contains(o)));
      // One wide item often stretches everything around it, so name the likely causes and only sample the rest.
      const tooWide = all.filter((el) => !el.children.length && el.getBoundingClientRect().width > vw * 0.9 && (styleOf(el).whiteSpace.includes("nowrap") || el.matches("img, video, canvas, pre, iframe") || /\S{25,}/.test(el.textContent)));
      tooWide.forEach((el) => add("pageScrollsSideways", `likely cause: ${name(el)} is ${round(el.getBoundingClientRect().width)}px wide`));
      leaves.slice(0, tooWide.length ? 2 : 6).forEach((el) => add("pageScrollsSideways", `${name(el)} ends at ${round(el.getBoundingClientRect().right)}px`));
    }
    for (const el of all) {
      if (styleOf(el).position !== "fixed") continue;
      const r = el.getBoundingClientRect();
      if ((r.left < -1 && r.right > 1) || (r.right > vw + 1 && r.left < vw - 1)) add("runsOffScreen", `${name(el)} spans ${round(r.left)} to ${round(r.right)}px in a ${vw}px window`);
    }
    for (const el of all) {
      const s = styleOf(el);
      if (!ownText(el) || s.display === "inline") continue;
      const overX = el.scrollWidth - el.clientWidth;
      const overY = el.scrollHeight - el.clientHeight;
      const clipsX = /hidden|clip/.test(s.overflowX);
      const clipsY = /hidden|clip/.test(s.overflowY);
      if (overX > 1 && clipsX && s.textOverflow !== "ellipsis") add("textCutOff", `${name(el)} by ${overX}px across`);
      else if (overX > 1 && s.overflowX === "visible") add("textEscapesBox", `${name(el)} by ${overX}px across`);
      if (overY > 2 && clipsY && s.webkitLineClamp === "none") add("textCutOff", `${name(el)} by ${overY}px down`);
    }

    // ---- Images ----
    for (const img of root.querySelectorAll("img")) {
      if (!img.complete || !visible(img)) continue;
      if (!img.naturalWidth) { add("brokenImage", img.currentSrc || img.src || name(img)); continue; }
      const drawn = img.clientWidth / img.clientHeight;
      const real = img.naturalWidth / img.naturalHeight;
      if (styleOf(img).objectFit === "fill" && Math.abs(drawn / real - 1) > 0.03) add("stretchedImage", `${name(img)} drawn ${round(drawn)}:1, file is ${round(real)}:1`);
      if (!img.hasAttribute("alt")) add("missingLabel", `${name(img)} has no alt attribute`);
    }

    // ---- Contrast ----
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const rgba = (c) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
    const lum = (c) => {
      const [r, g, b] = c.slice(0, 3).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const pageBase = rgba(getComputedStyle(document.documentElement).colorScheme.includes("dark") && matchMedia("(prefers-color-scheme: dark)").matches ? "#121212" : "#ffffff");
    const backdrop = (el) => {
      const layers = [];
      for (let n = el; n; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.backgroundImage !== "none" || s.backdropFilter !== "none") return null; // cannot be known from styles
        const c = rgba(s.backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] === 1) break;
      }
      return layers.reverse().reduce((under, c) => over(c, under), pageBase);
    };
    let unknownBackdrops = 0;
    for (const el of all) {
      if (!ownText(el) || el.matches(":disabled, [aria-disabled=true]")) continue;
      const bg = backdrop(el);
      if (!bg) { unknownBackdrops++; continue; }
      const s = styleOf(el);
      const [a, b] = [lum(over(rgba(s.color), bg)), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      const px = parseFloat(s.fontSize);
      const need = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5;
      if (ratio < need) add("lowContrast", `${name(el)} ${round(ratio)}:1, needs ${need}:1`);
    }

    // ---- Controls ----
    const controls = all.filter((el) => el.matches("a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=switch], [role=checkbox], [tabindex='0']"));
    const behind = new Map();
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const inlineLink = el.tagName === "A" && styleOf(el).display === "inline";
      const box = el.closest("label")?.getBoundingClientRect() || r;
      if (!inlineLink && (box.width < 24 || box.height < 24)) add("smallTarget", `${name(el)} ${round(box.width)}×${round(box.height)}`);
      const label = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.title || el.innerText?.trim() || el.labels?.length || el.querySelector("img[alt]:not([alt=''])") || (/^(submit|button|reset)$/.test(el.type) && el.value);
      if (!label) add("missingLabel", `${name(el)}${el.placeholder ? ` has only the placeholder "${el.placeholder}"` : " has no accessible name"}`);
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) {
        const hit = document.elementFromPoint(x, y);
        if (hit && !el.contains(hit) && !hit.contains(el) && !hit.closest("label")?.contains(el)) {
          // Behind an open dialog or menu is normal, so report those together instead of one by one.
          let overlay = hit;
          while (overlay && !/fixed|absolute/.test(getComputedStyle(overlay).position)) overlay = overlay.parentElement;
          const o = overlay?.getBoundingClientRect();
          if (o && !overlay.contains(el) && o.width * o.height > innerWidth * innerHeight * 0.4) behind.set(overlay, (behind.get(overlay) || 0) + 1);
          else add("coveredControl", `${name(el)} is under ${name(hit)}`);
        }
      }
    }

    if (behind.size) {
      const total = [...behind.values()].reduce((a, b) => a + b);
      const [front] = [...behind].sort((a, b) => b[1] - a[1])[0];
      add("behindOverlay", `${total} controls are behind ${name(front)}. Normal for an open dialog; check that Tab can't reach them`);
    }

    // ---- Odd one out among similar elements ----
    const PROPS = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopLeftRadius", "borderTopWidth", "fontSize", "fontWeight", "fontFamily", "lineHeight", "letterSpacing", "textTransform", "boxShadow", "gap"];
    const compare = (els, what, extra = []) => {
      if (els.length < 2) return;
      const odd = new Map();
      for (const [prop, get] of [...PROPS.map((p) => [p, (el) => styleOf(el)[p]]), ...extra]) {
        const tally = new Map();
        els.forEach((el) => tally.set(get(el), [...(tally.get(get(el)) || []), el]));
        if (tally.size < 2) continue;
        const [[usual, most], ...rest] = [...tally].sort((a, b) => b[1].length - a[1].length);
        if (els.length > 2 && most.length / els.length < 0.6) continue;
        rest.forEach(([value, some]) => some.forEach((el) => odd.set(el, [...(odd.get(el) || []), `${prop} ${value} (${els.length > 2 ? "usually" : "the other has"} ${usual})`])));
      }
      odd.forEach((diffs, el) => add("oddOneOut", `${name(el)} among ${els.length} ${what}: ${diffs.join(", ")}`));
    };
    const groupBy = (els, key) => {
      const groups = new Map();
      els.forEach((el) => { const k = key(el); if (k) groups.set(k, [...(groups.get(k) || []), el]); });
      return groups;
    };
    const isButton = (el) => el.matches("button, [role=button], input[type=submit], input[type=button]");
    // Buttons that look alike should match whatever their class, so group them by fill and border.
    // Bare buttons (icons, clickable cards) have no look to share, so those compare by class only.
    const bare = (el) => rgba(styleOf(el).backgroundColor)[3] === 0 && styleOf(el).borderTopWidth === "0px";
    groupBy(all.filter(isButton), (el) => (bare(el) ? el.classList[0] && `.${el.classList[0]}` : `${styleOf(el).backgroundColor} ${styleOf(el).borderTopWidth}`))
      .forEach((els) => compare(els, "similar buttons", [["height", (el) => round(el.getBoundingClientRect().height) + "px"]]));
    groupBy(all.filter((el) => !isButton(el)), (el) => (el.classList.length || /^(LI|TD|TH|H[1-6]|LABEL|INPUT|SELECT)$/.test(el.tagName)) && `${el.tagName}.${el.classList[0] || ""}`)
      .forEach((els, key) => compare(els, key.toLowerCase().replace(/\.$/, "")));

    // ---- Nearly aligned siblings and uneven gaps ----
    for (const parent of [root, ...all]) {
      const kids = [...parent.children].filter((k) => css.has(k) && /static|relative/.test(styleOf(k).position) && styleOf(k).display !== "inline");
      if (kids.length < 2) continue;
      const boxes = kids.map((k) => k.getBoundingClientRect());
      const stacked = boxes.every((b, i) => !i || b.top >= boxes[i - 1].bottom - 1);
      const inRow = boxes.every((b, i) => !i || b.left >= boxes[i - 1].right - 1);
      if (stacked === inRow) continue;
      const edge = stacked ? "left" : "top";
      boxes.forEach((b, i) => {
        if (!i) return;
        const off = Math.abs(b[edge] - boxes[i - 1][edge]);
        if (off >= 1 && off <= 3 && (stacked || Math.abs(b.height - boxes[i - 1].height) < 0.5)) add("nearlyAligned", `${name(kids[i])} ${edge} edge is ${round(off)}px off ${name(kids[i - 1])}`);
      });
      const singleLetters = kids.every((k) => k.textContent.trim().length <= 1 && !k.children.length);
      const sameKind = kids.length > 2 && !singleLetters && kids.every((k) => k.tagName === kids[0].tagName && k.classList[0] === kids[0].classList[0]);
      if (sameKind) {
        const gaps = boxes.slice(1).map((b, i) => Math.round(stacked ? b.top - boxes[i].bottom : b.left - boxes[i].right));
        if (Math.max(...gaps) - Math.min(...gaps) > 1 && !/space-/.test(styleOf(parent).justifyContent)) add("unevenGaps", `inside ${name(parent)}: ${gaps.slice(0, 12).join(", ")}px`);
      }
    }

    // ---- Values in use, rarest last: one-offs next to a common value are suspects ----
    const usage = (prop, els) => {
      const t = {};
      els.forEach((el) => { const v = styleOf(el)[prop]; t[v] = (t[v] || 0) + 1; });
      return Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([v, n]) => `${v} ×${n}`).join(", ");
    };
    const texts = all.filter(ownText);
    // Say so when content was skipped, so an empty result isn't mistaken for a clean page.
    const unseen = [...root.querySelectorAll("*")].filter((el) => !css.has(el) && ownText(el) && !el.closest("script, style, noscript, svg") && !srOnly(el) && el.checkVisibility()).length;

    const report = {};
    for (const [kind, items] of Object.entries(found)) {
      const unique = [...new Set(items)];
      report[kind] = unique.slice(0, limit);
      if (unique.length > limit) report[kind].push(`…and ${unique.length - limit} more`);
    }
    return {
      page: `${location.pathname} at ${vw}×${document.documentElement.clientHeight}, ${matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"}`,
      checked: all.length,
      warning: unseen ? `${unseen} text elements were skipped because they are transparent or hidden${unseen > texts.length ? ". Most of the page was not checked: an entrance animation may not have run. Bring the tab to the front, scroll, and run again" : ""}` : undefined,
      findings: report,
      inUse: {
        fontSize: usage("fontSize", texts),
        textColor: usage("color", texts),
        radius: usage("borderTopLeftRadius", all),
      },
      notChecked: unknownBackdrops ? `contrast of ${unknownBackdrops} text elements over images, gradients or blur` : undefined,
    };
  };
})();
