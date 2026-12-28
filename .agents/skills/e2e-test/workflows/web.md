# Web apps, browser extensions, Electron

## Launch

- Start it the way the project documents (`package.json` scripts, README, `.claude/launch.json`). Use the built-in browser if this session has one, then a connected Chrome, then Playwright if the project already uses it. In a cloud session, follow [cloud.md](cloud.md) instead.
- Test the dev server while iterating. Before finishing, also run the production build (`build` then `preview` or `start`) if the change touches routing, environment variables, assets, CSS or bundling, since those are where the two differ.
- **Stale code**: hard reload, and check for a service worker or a second server on another port. Look for something only the new code has.
- Prefer a clean profile or cleared storage for a first-run pass, then a second pass with existing data.

## Drive

Click, type and press keys through the browser tools. Use injected JavaScript to inspect, not to perform the steps: `element.click()` works on covered, disabled-looking and off-screen buttons that no person could press.

After each step, read the console and the network list. Look for errors, failed or duplicated requests, and wrong payloads. Then reload to see what persisted.

## Cases particular to the web

- Back, forward, refresh and a deep link pasted into a new tab, at every step of a flow.
- Two tabs open on the same data.
- Enter to submit, Tab order, Escape to close, focus returned after a dialog closes.
- User text containing `<img src=x onerror=...>` shows as text and never runs.
- Slow and failed requests. If the tools can't throttle, stop the backend or override `fetch` for one call.
- Autofill, paste, browser zoom at 200%.

## Look

Capture at about 375, 768 and 1280 px wide in light and dark, then sweep the widths between. Resize the viewport rather than guessing from CSS. Reset the size and theme when you finish.

### Layout audit

`scripts/layout-audit.js` in this skill's folder measures the page and lists sideways scrolling, cut-off text, low contrast, small or covered controls, stretched images, near-miss alignment, uneven gaps, and elements whose padding, radius or type differs from their siblings.

1. Serve the script from its folder, leaving the project untouched:

   ```bash
   python3 -m http.server 8799 --bind 127.0.0.1 --directory <this skill's folder>/scripts
   ```

   Run it in the background, pick another port if that one is taken, and stop it at the end.
2. In the page, run:

   ```js
   await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "http://127.0.0.1:8799/layout-audit.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
   __layoutAudit()
   ```

   With Playwright, use `page.addScriptTag({ path })`. If the site's security policy blocks the script, paste the file's contents into the page's JavaScript tool.
3. After a reload, load it again. Run it at each size, in each theme, and in each state worth checking (dialog open, long text, empty), because it only sees what is visible now. Read its `warning` and `checked` count before trusting a short list: pages that fade in may not do so in a background tab, and hidden content isn't checked.

Its findings are leads. Confirm each by looking, and drop those that are deliberate. It can't judge hierarchy, wording, motion or whether the page makes sense, so it adds to looking and doesn't replace it.

## Browser extensions

- Load the unpacked build in a throwaway profile: `npx web-ext run` for Firefox, or Chrome with `--user-data-dir=<temp folder>` and the extension loaded from `chrome://extensions`. Some Chrome versions ignore `--load-extension`, so check that it actually loaded.
- Test each part separately and then together: popup, options page, content script, background worker. Each has its own console.
- Let the background worker go idle and wake it again. State kept only in memory disappears.
- Try pages that restrict extensions (browser settings, the add-on store, PDFs), pages with strict security policies, single-page apps that change URL without loading, and tabs that were open before the extension was installed.
- If it ships to both Chrome and Firefox, test both.

## Electron

Test as a web page plus a [Mac app](macos.md): several windows, quit and reopen, offline launch, and the packaged build as well as the dev one.
